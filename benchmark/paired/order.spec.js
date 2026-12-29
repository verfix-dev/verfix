const { test, expect } = require('playwright/test');

// Mirror broken-api/verfix.config.json. This fixture issues one order POST.
test('Placing an order succeeds', async ({ page }) => {
  await page.goto(process.env.ORDER_URL);
  const response = page.waitForResponse(r => r.url().endsWith('/api/order'));
  await page.getByTestId('place-order').click();
  const status = (await response).status();
  expect(status >= 200 && status < 400, 'order HTTP ' + status).toBe(true);
});
