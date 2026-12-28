import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { runAssertions } from '../../src/assertions/engine';
import { AssertionType } from '../../src/assertions/types';

async function main() {
  const browser = await chromium.launch();
  const dir = await mkdtemp(join(tmpdir(), 'verfix-state-'));
  try {
    const page = await browser.newPage();
    await page.setContent('<button disabled>Submit</button><div role="button" aria-disabled="true">Next</div><i hidden></i><i>Visible</i>');
    async function check(type: AssertionType, selector: string, passed: boolean, timeout = 200) {
      const [result] = await runAssertions(page, [{ type, selector, timeout }], [], [], dir, 'state');
      assert.equal(result.passed, passed, JSON.stringify(result));
      return result;
    }
    await check('selector_disabled', 'button', true);
    await check('selector_disabled', '[role=button]', true);
    await check('selector_enabled', 'button', false);
    await check('selector_disabled', 'button, div', false);
    for (const type of ['selector_enabled', 'selector_disabled'] as const) {
      assert.equal((await check(type, '#missing', false)).failure_type, 'selector_not_found');
    }
    await check('selector_hidden', 'i', false);
    await check('selector_hidden', '#missing', true);
    await check('selector_hidden', '', false);
    await page.evaluate(() => { setTimeout(() => { document.querySelector('button')!.disabled = false; }, 150); });
    await check('selector_enabled', 'button', true, 2000);
    await page.evaluate(() => { setTimeout(() => { document.querySelectorAll('i')[1].hidden = true; }, 150); });
    await check('selector_hidden', 'i', true, 2000);
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
