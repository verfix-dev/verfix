import { z } from 'zod';

// Parse the original JSON here. The normal config parser can discard unknown
// properties, which could silently weaken a test during export.
const literal = z.string().min(1).refine(s => !s.includes('${'), 'Interpolation is unsupported');
const timeout = z.number().int().positive().default(15000);
const step = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('navigate'), url: literal, timeout }),
  z.strictObject({ action: z.literal('click'), selector: literal, timeout }),
]);
const check = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text_visible'), value: literal, selector: literal.optional() }),
  z.strictObject({ type: z.literal('selector_visible'), selector: literal }),
  z.strictObject({ type: z.literal('url_contains'), value: literal }),
  z.strictObject({ type: z.literal('title_contains'), value: literal }),
]);
const config = z.strictObject({
  baseUrl: literal,
  mode: z.literal('strict'),
  flows: z.array(z.strictObject({
    name: literal,
    id: literal.optional(),
    steps: z.array(step).min(1),
    assertions: z.array(check).min(1),
  })).length(1),
});

function httpUrl(value: string, path: string, baseUrl?: string): string {
  const url = URL.canParse(value, baseUrl) ? new URL(value, baseUrl) : null;
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw Error(path + ' requires an HTTP(S) URL without embedded credentials');
  }
  return url.href;
}

const q = (s: string) => JSON.stringify(s);

function assertion(a: z.infer<typeof check>): string {
  switch (a.type) {
    case 'text_visible': {
      const scope = a.selector ? 'page.locator(' + q(a.selector) + ')' : 'page';
      return `expect(await ${scope}.getByText(${q(a.value)}, { exact: false }).filter({ visible: true }).first().isVisible(), ${q('Expected visible text ' + a.value)}).toBe(true);`;
    }
    case 'selector_visible':
      return `expect(await page.locator(${q(a.selector)}).isVisible(), ${q('Expected visible selector ' + a.selector)}).toBe(true);`;
    case 'url_contains':
      return `expect(page.url()).toContain(${q(a.value)});`;
    case 'title_contains':
      return `expect((await page.title()).toLowerCase()).toContain(${q(a.value.toLowerCase())});`;
  }
}

export function exportPlaywright(input: unknown): string {
  const parsed = config.safeParse(input);
  if (!parsed.success) {
    throw Error(parsed.error.issues.map(i => (i.path.join('.') || 'config') + ': ' + i.message).join('\n'));
  }
  const { baseUrl, flows: [flow] } = parsed.data;
  const base = httpUrl(baseUrl, 'baseUrl');
  const lines = [
    `test.setTimeout(${Math.max(4, 2 + flow.steps.length + flow.assertions.length) * 15000});`,
    `await page.goto(${q(base)}, { waitUntil: 'domcontentloaded', timeout: 15000 });`,
    'await settle(8000);',
  ];
  for (const [i, step] of flow.steps.entries()) {
    if (step.action === 'navigate') {
      const url = httpUrl(step.url, `flows.0.steps.${i}.url`, base);
      lines.push(`await page.goto(${q(url)}, { waitUntil: 'load', timeout: ${step.timeout} });`);
    } else {
      const target = `page.locator(${q(step.selector)}).first()`;
      lines.push(`await ${target}.waitFor({ state: 'visible', timeout: ${step.timeout} });`);
      lines.push(`await ${target}.click({ timeout: ${step.timeout} });`);
    }
  }
  lines.push('await settle(5000);', ...flow.assertions.map(assertion));

  // Match the engine's best-effort DOM stabilization before snapshot checks.
  return `import { test, expect } from 'playwright/test';

test(${q(flow.name)}, async ({ page }) => {
  async function settle(timeout: number) {
    await page.waitForFunction(() => new Promise<boolean>(resolve => {
      const finish = () => { observer.disconnect(); resolve(true); };
      let timer = setTimeout(finish, 400);
      const observer = new MutationObserver(() => {
        clearTimeout(timer);
        timer = setTimeout(finish, 400);
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    }), undefined, { timeout }).catch(() => console.warn('DOM did not stabilize'));
  }

  ${lines.join('\n  ')}
});
`;
}
