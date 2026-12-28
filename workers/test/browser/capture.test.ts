import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { EventTracker } from '../../src/artifacts/event-tracker';
import { FlowStep, JobPayload } from '../../src/assertions/types';
import { executeFlow } from '../../src/browser/flow-executor';

async function main() {
  const browser = await chromium.launch();
  const dir = await mkdtemp(join(tmpdir(), 'verfix-capture-'));
  const log = console.log;
  const logs: unknown[][] = [];
  console.log = (...args) => logs.push(args);
  try {
    const page = await browser.newPage();
    await page.setContent('<b id="ref"></b><input id="search"><textarea></textarea><input type="password">');
    const literal = 'private-canary ${RANDOM} "# x & $1';
    await page.locator('#ref').evaluate((el, value) => { el.textContent = value; }, literal);
    const tracker = new EventTracker('capture', dir, 'strict');
    const job: JobPayload = { id: 'test', url: 'http://localhost', task: 'capture', timeout: 500 };
    const run = (...steps: FlowStep[]) => executeFlow(page, { name: 'capture', steps }, job, tracker);
    const read: FlowStep = { action: 'capture', as: 'ref', source: 'text', target: { selector: '#ref' } };
    const fill: FlowStep = { action: 'type', fromCapture: 'ref', target: { selector: '#search' } };
    await run(read, fill,
      { ...read, source: 'input', as: 'saved', target: fill.target },
      { ...fill, fromCapture: 'saved', target: { selector: 'textarea' } });
    assert.equal(await page.locator('textarea').inputValue(), literal);
    assert.equal(tracker.getEvents().length, 4);
    await assert.rejects(run(fill), /Undefined capture/);
    await assert.rejects(run(read, read), /Duplicate capture/);
    await assert.rejects(run(read, { ...fill, value: 'override' }), /without frame/);
    await assert.rejects(run(read, { ...fill, target: read.target }), /^Error: Could not fill the capture destination$/);
    await assert.rejects(run({ ...read, target: { selector: 'input' } }), /exactly one/);
    await assert.rejects(run({ ...read, timeout: 75, target: { selector: '#absent' } }), /exactly one/);
    await assert.rejects(run({ ...read, source: 'input', target: { selector: '[type=password]' } }), /Unsupported/);
    assert.ok(!JSON.stringify([logs, tracker.getEvents()]).includes('private-canary'));
  } finally {
    console.log = log;
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
