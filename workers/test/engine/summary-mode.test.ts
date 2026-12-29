/** Failure enrichment must respect strict mode even with a working provider. */
import assert from 'assert';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { setImmediate } from 'timers/promises';
import { JobPayload } from '../../src/assertions/types';
import { runVerification, shutdownEngine } from '../../src/engine';

async function main() {
  const artifactsDir = mkdtempSync(join(tmpdir(), 'verfix-summary-'));
  const originalFetch = globalThis.fetch;
  const originalEnv = process.env;
  let requests = 0;
  try {
    process.env = { ...originalEnv, AI_PROVIDER: 'openai', OPENAI_API_KEY: 'fixture' };
    globalThis.fetch = async () => {
      requests++;
      const content = JSON.stringify({ likely_root_cause: 'Fixture title mismatch' });
      return Response.json({ choices: [{ message: { content } }] });
    };

    const cases: Array<{ id: string; mode?: JobPayload['mode']; strictFlow?: boolean }> = [
      { id: 'default' },
      { id: 'strict', mode: 'strict' },
      { id: 'mixed', mode: 'assisted', strictFlow: true },
      { id: 'assisted', mode: 'assisted' },
    ];
    const observed: Record<string, number> = {};
    const expected: Record<string, number> = {};
    for (const awaitSummary of [true, false]) {
      for (const { id, mode, strictFlow } of cases) {
        const name = id + (awaitSummary ? '-inline' : '-detached');
        const before = requests;
        const job: JobPayload = {
          id: name, mode, task: 'Check title', url: 'data:text/html,<title>Actual</title>',
          assertions: [{ type: 'title_contains', value: 'Expected' }],
        };
        if (strictFlow) {
          job.flows = [{ name: 'strict flow', mode: 'strict', steps: [], assertions: job.assertions }];
          delete job.assertions;
        }
        const result = await runVerification(job, { artifactsDir, awaitSummary });
        // The fixture responds synchronously. Drain detached summary microtasks.
        await setImmediate();
        assert.strictEqual(result.status, 'completed', name);
        assert.strictEqual(result.passed, false, name);
        assert.strictEqual(result.assertions[0].type, 'title_contains', name);
        observed[name] = requests - before;
        expected[name] = id === 'assisted' ? 1 : 0;
        if (id === 'assisted') {
          assert.strictEqual(result.ai_summary?.likely_root_cause, 'Fixture title mismatch', name);
        }
      }
    }
    assert.deepStrictEqual(observed, expected);
    console.log('✓ strict failures stay local and assisted summaries still work');
  } finally {
    globalThis.fetch = originalFetch;
    process.env = originalEnv;
    await shutdownEngine();
    rmSync(artifactsDir, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
