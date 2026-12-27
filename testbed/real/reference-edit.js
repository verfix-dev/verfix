// Example direct Playwright probe. Run: npm run explore -- edit testbed/real/reference-edit.js
const assert = require('node:assert/strict');

module.exports = async ({ page, title, read }) => {
  const before = await read(title);
  assert.equal(before.text, 'Orchid garden');
  const article = page.locator('[data-tiddler-title="' + title + '"]');
  await article.getByTitle('Edit this tiddler', { exact: true }).click();
  await page.frameLocator('iframe').locator('textarea').fill('Revised budget');
  await page.getByTitle('Confirm changes to this tiddler', { exact: true }).click();
  await article.getByText('Revised budget', { exact: true }).waitFor();
  // Poll the independent server read, never repeat the edit.
  const deadline = Date.now() + 5000;
  while ((await read(title))?.text !== 'Revised budget') {
    if (Date.now() >= deadline) throw new Error('UI changed but saved note did not');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  console.log('Confirmed: original server value, edited UI and saved body agree.');
};
