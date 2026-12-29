import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { runAssertions } from '../../src/assertions/engine';
import type { AssertionDefinition } from '../../src/assertions/types';

async function main() {
  const browser = await chromium.launch();
  const dir = await mkdtemp(join(tmpdir(), 'verfix-field-'));
  try {
    const page = await browser.newPage();
    await page.route('http://localhost/draft', route => route.fulfill({ contentType: 'text/html', body: `
      <input id="reason" maxlength="3" value="old" data-empty="">
      <textarea></textarea><input type="password">
      <script>
        const saved = localStorage.getItem('draft');
        if (saved) setTimeout(() => document.querySelector('#reason').value = saved, 120);
      </script>` }));
    await page.goto('http://localhost/draft');
    async function check(a: AssertionDefinition, passed: boolean) {
      const [result] = await runAssertions(page, [{ timeout: 200, ...a }], [], [], dir, 'field');
      assert.equal(result.passed, passed, JSON.stringify(result));
      return result;
    }
    const field = { type: 'input_value', selector: '#reason', value: 'abc' } as const;
    const attr = { type: 'attribute_equals', selector: '#reason', attribute: 'maxlength', value: '3' } as const;
    await page.fill('#reason', 'abcd');
    await check(field, true);
    await check(attr, true);
    await check({ ...attr, value: '4' }, false);
    await check({ ...attr, attribute: 'value', value: 'old' }, true);
    await check({ ...attr, attribute: 'data-empty', value: '' }, true);
    await check({ ...attr, attribute: 'data-missing', value: '' }, false);
    await check({ ...field, selector: 'textarea', value: '' }, true);
    await check({ ...field, selector: 'input' }, false);
    await page.locator('#reason').evaluate((el: HTMLInputElement) => localStorage.setItem('draft', el.value));
    await page.reload();
    await check({ ...field, timeout: 2500 }, true);
    await page.fill('[type=password]', 'private-actual');
    const failure = await check({ ...field, selector: '[type=password]', value: 'private-expected' }, false);
    assert.doesNotMatch(JSON.stringify(failure), /private-(actual|expected)/);
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
