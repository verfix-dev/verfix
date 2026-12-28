import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { runAssertions } from '../../src/assertions/engine';
import type { AssertionDefinition } from '../../src/assertions/types';

async function main() {
  const browser = await chromium.launch();
  const dir = await mkdtemp(join(tmpdir(), 'verfix-pattern-'));
  try {
    const page = await browser.newPage();
    const pattern = '^\\d+ matching records$';
    async function check(options: Partial<AssertionDefinition>, passed: boolean) {
      const [result] = await runAssertions(page, [{
        type: 'text_visible', selector: '#results', timeout: 250, ...options,
      }], [], [], dir, 'pattern');
      assert.equal(result.passed, passed, JSON.stringify(result));
    }
    await page.setContent(`<div id="results"><span hidden>1 matching records</span>
      <p>undefined matching records</p><b>$12.50</b></div><span>3 matching records</span>`);
    await check({ pattern }, false);
    await check({ pattern: '[' }, false);
    await check({ pattern, value: '$12.50' }, false);
    await check({ value: '$12.50' }, true);
    await check({ value: pattern }, false);
    await page.evaluate(() => { document.querySelector('p')!.textContent = '0 matching records'; });
    await check({ pattern }, true);
    await page.evaluate(() => {
      setTimeout(() => { document.querySelector('p')!.textContent = '12 matching records'; }, 150);
    });
    await check({ pattern: '^[0-9]{2} matching records$', timeout: 2500 }, true);
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
