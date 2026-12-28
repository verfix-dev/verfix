import type { Page } from 'playwright';
import type { AssertionDefinition } from './types';

// Read and compare in one browser operation. Never copy field contents into
// failure details, including on ambiguous matches or password inputs.
export async function checkField(page: Page, assertion: AssertionDefinition) {
  const { selector, value, attribute } = assertion;
  const isAttribute = assertion.type === 'attribute_equals';
  if (typeof selector !== 'string' || !selector.trim() || typeof value !== 'string' ||
      (isAttribute && (typeof attribute !== 'string' || !attribute.trim()))) {
    return { passed: false, error: assertion.type + ' requires a selector, string value' +
      (isAttribute ? ' and attribute name' : '') };
  }
  const target = page.locator(selector);
  const deadline = Date.now() + (typeof assertion.timeout === 'number' && Number.isFinite(assertion.timeout) ? assertion.timeout : 5000);
  const details: Record<string, unknown> = { selector, ...(isAttribute && { attribute }) };
  try {
    do {
      const state = await target.evaluateAll((elements, expected) => {
        if (!elements.length) return 'absent';
        if (elements.length !== 1) return 'ambiguous';
        const el = elements[0];
        if (expected.attribute) {
          const actual = el.getAttribute(expected.attribute);
          if (actual === null) return 'attribute missing';
          return actual === expected.value ? 'matched' : 'attribute mismatch';
        }
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) {
          return 'unsupported field';
        }
        return el.value === expected.value ? 'matched' : 'value mismatch';
      }, { value, attribute: isAttribute ? attribute : undefined });
      if (state === 'matched') return { passed: true, details: { ...details, state } };
      details.state = state;
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      await new Promise(resolve => setTimeout(resolve, Math.min(50, remaining)));
    } while (Date.now() < deadline);
    return { passed: false, details, error: assertion.type + ': ' + details.state };
  } catch {
    return { passed: false, details, error: 'Unable to inspect target. Check selector syntax and page availability.' };
  }
}
