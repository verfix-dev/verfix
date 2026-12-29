/**
 * Unit tests for the form-interaction flow steps: `select_option`,
 * `check` / `uncheck`, `hover`, and `upload_file`.
 *
 * Uses a lightweight fake Page except for the Chromium redaction regressions.
 * Run with: ts-node test/browser/form-steps.test.ts
 */

import assert from 'assert';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { chromium, Page } from 'playwright';
import { runExploration } from '../../src/ai/exploration';
import { _resetAdapterCache } from '../../src/ai/adapters/registry';
import { EventTracker } from '../../src/artifacts/event-tracker';
import { executeFlow } from '../../src/browser/flow-executor';
import { Flow, JobPayload } from '../../src/assertions/types';

function makeFakePage() {
  const calls: Array<{ method: string; arg?: unknown }> = [];
  const locator = {
    waitFor: async () => {},
    selectOption: async (value: string) => { calls.push({ method: 'selectOption', arg: value }); },
    check: async () => { calls.push({ method: 'check' }); },
    uncheck: async () => { calls.push({ method: 'uncheck' }); },
    hover: async () => { calls.push({ method: 'hover' }); },
    setInputFiles: async (files: unknown) => { calls.push({ method: 'setInputFiles', arg: files }); },
    first: function () { return this; },
  };
  const page = {
    locator: () => locator,
    getByText: () => locator,
  } as any;
  return { page, calls };
}

const job: JobPayload = { id: 'exec_test', task: 't', url: 'https://example.com', mode: 'strict' };

async function test_select_option_passes_value_to_locator() {
  const { page, calls } = makeFakePage();
  const flow: Flow = {
    name: 'filters',
    steps: [
      { action: 'select_option', target: { selector: '#country' }, value: 'India', timeout: 500 },
    ],
  };
  await executeFlow(page, flow, job);
  assert.deepStrictEqual(calls, [{ method: 'selectOption', arg: 'India' }]);
  console.log('✓ select_option calls selectOption with the step value');
}

async function test_check_and_uncheck_call_matching_methods() {
  const { page, calls } = makeFakePage();
  const flow: Flow = {
    name: 'consent',
    steps: [
      { action: 'check', target: { selector: '#tos' }, timeout: 500 },
      { action: 'uncheck', target: { selector: '#newsletter' }, timeout: 500 },
    ],
  };
  await executeFlow(page, flow, job);
  assert.deepStrictEqual(calls.map(c => c.method), ['check', 'uncheck']);
  console.log('✓ check/uncheck call the matching locator methods');
}

async function test_hover_calls_hover_on_locator() {
  const { page, calls } = makeFakePage();
  const flow: Flow = {
    name: 'menu',
    steps: [
      { action: 'hover', target: { selector: '#user-menu' }, timeout: 500 },
    ],
  };
  await executeFlow(page, flow, job);
  assert.deepStrictEqual(calls.map(c => c.method), ['hover']);
  console.log('✓ hover calls hover on the locator');
}

async function test_optional_form_step_is_skipped_on_failure() {
  const { page, calls } = makeFakePage();
  (page.locator as any) = () => ({
    waitFor: async () => { throw new Error('not found'); },
    first: function () { return this; },
  });
  const flow: Flow = {
    name: 'optional-consent',
    steps: [
      { action: 'check', target: { selector: '#maybe-banner' }, optional: true, timeout: 200 },
    ],
  };
  await executeFlow(page, flow, job); // must not throw
  assert.deepStrictEqual(calls, []);
  console.log('✓ optional form step is skipped, not fatal, when its target is missing');
}

async function test_upload_file_inline_content_builds_buffer() {
  const { page, calls } = makeFakePage();
  const flow: Flow = {
    name: 'import',
    steps: [
      {
        action: 'upload_file',
        target: { selector: 'input[type=file]' },
        file: { name: 'note.csv', content: 'a,b\n1,2', mimeType: 'text/csv' },
        timeout: 500,
      },
    ],
  };
  await executeFlow(page, flow, job);
  const arg = calls[0].arg as { name: string; mimeType: string; buffer: Buffer };
  assert.strictEqual(calls[0].method, 'setInputFiles');
  assert.strictEqual(arg.name, 'note.csv');
  assert.strictEqual(arg.mimeType, 'text/csv');
  assert.strictEqual(arg.buffer.toString('utf8'), 'a,b\n1,2');
  console.log('✓ upload_file with inline content materializes a named buffer');
}

async function test_upload_file_base64_decodes_binary() {
  const { page, calls } = makeFakePage();
  const payload = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes
  const flow: Flow = {
    name: 'avatar',
    steps: [
      {
        action: 'upload_file',
        target: { selector: 'input[type=file]' },
        file: { name: 'a.png', content: payload.toString('base64'), encoding: 'base64', mimeType: 'image/png' },
        timeout: 500,
      },
    ],
  };
  await executeFlow(page, flow, job);
  const arg = calls[0].arg as { buffer: Buffer };
  assert.ok(payload.equals(arg.buffer), 'base64 content should decode to the original bytes');
  console.log('✓ upload_file decodes base64 content to binary');
}

async function test_upload_file_missing_fixture_fails_clearly() {
  const { page } = makeFakePage();
  const flow: Flow = {
    name: 'import',
    steps: [
      { action: 'upload_file', target: { selector: 'input[type=file]' }, file: 'fixtures/does-not-exist.csv', timeout: 500 },
    ],
  };
  let err: Error | undefined;
  try { await executeFlow(page, flow, job); } catch (e: any) { err = e; }
  assert.ok(err, 'missing fixture should fail the flow');
  assert.ok(/file not found/.test(err!.message), `error should say file not found, got: ${err!.message}`);
  assert.ok(/inline/.test(err!.message), `error should point at the inline alternative, got: ${err!.message}`);
  console.log('✓ upload_file with a missing fixture path fails with a pointer to inline content');
}

async function test_upload_file_without_file_field_fails() {
  const { page } = makeFakePage();
  const flow: Flow = {
    name: 'import',
    steps: [
      { action: 'upload_file', target: { selector: 'input[type=file]' }, timeout: 500 },
    ],
  };
  let err: Error | undefined;
  try { await executeFlow(page, flow, job); } catch (e: any) { err = e; }
  assert.ok(err && /requires "file"/.test(err.message), `should demand a file field, got: ${err?.message}`);
  console.log('✓ upload_file without a file field fails with a clear message');
}

async function withDiagnostics(check: (page: Page, tracker: EventTracker, logs: string[]) => Promise<void>) {
  const browser = await chromium.launch();
  const dir = mkdtempSync(join(tmpdir(), 'verfix-redaction-'));
  const tracker = new EventTracker(job.id, dir, 'strict');
  const logs: string[] = [];
  const original = { log: console.log, warn: console.warn, error: console.error };
  try {
    const page = await browser.newPage();
    console.log = console.warn = console.error = (...args) => { logs.push(args.join(' ')); };
    await check(page, tracker, logs);
  } finally {
    Object.assign(console, original);
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

function assertPrivate(diagnostics: Record<string, unknown>) {
  const leaks = Object.entries(diagnostics)
    .filter(([, data]) => JSON.stringify(data).includes('private-marker-'))
    .map(([source]) => source);
  assert.deepStrictEqual(leaks, [], 'form values leaked into ' + leaks.join(', '));
}

async function test_form_values_stay_out_of_diagnostics() {
  await withDiagnostics(async (page, tracker, logs) => {
    const errors: string[] = [];
    for (const action of ['type', 'select_option'] as const) {
      const value = `private-marker-${action}`;
      const target = { selector: '#field' };
      await page.setContent(action === 'type'
        ? '<input type="password" id="field">'
        : `<select id="field"><option>Other</option><option value="${value}">Choice</option></select>`);
      await executeFlow(page, { name: 'success', steps: [{ action, target, value }] }, job, tracker);
      assert.strictEqual(await page.inputValue('#field'), value);

      // Wrong control forces Playwright to report a real action failure.
      await page.setContent(`<div id="field">Wrong control</div>
        <input type="password" data-echo="${value}" value="${value}"><button>Retry</button>
        <sample-field aria-label="retry"></sample-field>`);
      await page.evaluate(() => {
        document.title = '';
        if (!customElements.get('sample-field')) {
          customElements.define('sample-field', class extends HTMLElement {
            constructor() { super(); document.title += 'constructed'; }
          });
        }
      });
      const title = await page.title();
      const step = { action, target, value, timeout: 500 };
      await executeFlow(page, { name: 'optional', steps: [
        { ...step, optional: true },
        { ...step, target: undefined, optional: true },
      ] }, job, tracker);
      await assert.rejects(
        executeFlow(page, { name: 'required', steps: [step] }, job, tracker),
        (err: Error) => {
          errors.push(err.message, err.stack || '');
          return Boolean(err.message);
        },
      );
      const events = tracker.getEvents().filter(event => event.metadata?.action === action);
      assert.deepStrictEqual(events.map(event => event.type), ['action', 'action', 'action', 'retry']);
      assert.strictEqual(events.filter(event => event.metadata?.skipped).length, 2);
      assert.ok(events.every(event => event.message.includes(action)));
      // The retry must describe the failed page before the next step runs.
      const retry = events[3];
      assert.match(retry.dom_snippet || '', /button/);
      assert.strictEqual(await page.title(), title, 'diagnostics must not construct page elements');
    }
    assertPrivate({ logs, events: tracker.getEvents(), errors });
  });
}

async function test_exploration_keeps_typed_values_private() {
  await withDiagnostics(async (page, tracker, logs) => {
    await page.setContent('<input type="password" id="field" oninput="alert(this.value);document.title=this.value"><div id="wrong">Wrong control</div><input id="short"><a data-testid="save">Save</a>');
    const first = 'private-marker-success';
    const second = 'private-marker-failure';
    const responses = [
      { action: 'type', targetSelector: '#field', value: first, thought: `Enter ${first} and then ${second}` },
      { action: 'type', targetSelector: '#wrong', value: second, thought: `Try ${second}` },
      { action: 'type', targetSelector: '#short', value: 'a', thought: 'Check short input' },
      { action: 'fail', thought: `Entered ${first} but could not enter ${second}` },
    ];
    const prompts: string[] = [];
    const originalFetch = globalThis.fetch;
    const originalEnv = process.env;
    try {
      process.env = { ...originalEnv, AI_PROVIDER: 'openai', OPENAI_API_KEY: 'fixture' };
      _resetAdapterCache();
      // Only the provider HTTP boundary is stubbed. Exercise the actual
      // adapter, prompt builder, Playwright actions and timeline recorder.
      globalThis.fetch = async (_, init) => {
        prompts.push(JSON.parse(String(init?.body)).messages[1].content);
        const content = JSON.stringify(responses.shift());
        return Response.json({ choices: [{ message: { content } }] });
      };
      const result = await runExploration(page, `Check form using ${first}`, tracker);
      assert.strictEqual(result.passed, false);
      assert.strictEqual(await page.inputValue('#field'), first);
      assert.strictEqual(prompts.length, 4);
      assert.ok(prompts[3].includes('<a data-testid="save">'));
      assert.match(prompts[1], /\[success\] type #field/);
      assert.match(prompts[2], /\[error\] type #wrong/);
      const events = tracker.getEvents();
      assert.deepStrictEqual(events.map(event => event.type), ['action', 'retry', 'action', 'ai_reasoning']);
      assertPrivate({ logs, events, result, laterPrompts: prompts.slice(1) });
    } finally {
      globalThis.fetch = originalFetch;
      process.env = originalEnv;
      _resetAdapterCache();
    }
  });
}

const tests: Array<{ name: string; fn: () => Promise<void> }> = [
  { name: 'test_exploration_keeps_typed_values_private', fn: test_exploration_keeps_typed_values_private },
  { name: 'test_form_values_stay_out_of_diagnostics', fn: test_form_values_stay_out_of_diagnostics },
  { name: 'test_select_option_passes_value_to_locator', fn: test_select_option_passes_value_to_locator },
  { name: 'test_check_and_uncheck_call_matching_methods', fn: test_check_and_uncheck_call_matching_methods },
  { name: 'test_hover_calls_hover_on_locator', fn: test_hover_calls_hover_on_locator },
  { name: 'test_optional_form_step_is_skipped_on_failure', fn: test_optional_form_step_is_skipped_on_failure },
  { name: 'test_upload_file_inline_content_builds_buffer', fn: test_upload_file_inline_content_builds_buffer },
  { name: 'test_upload_file_base64_decodes_binary', fn: test_upload_file_base64_decodes_binary },
  { name: 'test_upload_file_missing_fixture_fails_clearly', fn: test_upload_file_missing_fixture_fails_clearly },
  { name: 'test_upload_file_without_file_field_fails', fn: test_upload_file_without_file_field_fails },
];

(async () => {
  console.log('\nRunning form-steps tests...\n');
  let passed = 0;
  let failed = 0;
  for (const t of tests) {
    try {
      await t.fn();
      passed++;
    } catch (e: any) {
      console.error(`✗ ${t.name}: ${e.message}`);
      failed++;
    }
  }
  console.log(`\n${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
})();
