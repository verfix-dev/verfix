/**
 * Unit tests for the additive assertion options: `acceptStatuses` on
 * network_request_success, `exclude` on no_console_errors, `selector`
 * scoping on text_visible, and the richer error/fix_hint text these
 * assertions now carry on failure.
 *
 * Uses a lightweight fake Playwright Page. No browser is launched.
 * Run with: ts-node test/assertions/assertion-options.test.ts
 */

import assert from 'assert';
import { runAssertions } from '../../src/assertions/engine';
import { AssertionDefinition, ConsoleLine, NetworkRequest } from '../../src/assertions/types';

function makeFakePage(opts: { url?: string } = {}) {
  return {
    url: () => opts.url ?? 'https://example.com/',
    title: async () => '',
    locator: (_selector: string) => ({ isVisible: async () => true }),
    getByText: (_text: string, _o?: unknown) => ({ isVisible: async () => true }),
    screenshot: async (_o?: unknown) => Buffer.from(''),
  } as any;
}

function req(url: string, method: string, status: number): NetworkRequest {
  return { url, method, status, timing_ms: 10, timestamp: new Date().toISOString() };
}

// ─── network_request_success / acceptStatuses ─────────────────────────────

async function test_default_range_rejects_409() {
  const assertions: AssertionDefinition[] = [{ type: 'network_request_success', value: '/api/auth/login' }];
  const requests = [req('https://x/api/auth/login', 'POST', 409)];
  const [result] = await runAssertions(makeFakePage(), assertions, [], requests, '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false, 'default range should reject 409');
  assert.ok(result.error?.includes('409'), `error should mention 409, got: ${result.error}`);
  assert.ok(result.fix_hint?.includes('acceptStatuses'), `fix_hint should mention acceptStatuses, got: ${result.fix_hint}`);
  console.log('✓ default acceptStatuses range rejects 409, error/fix_hint name it');
}

async function test_accept_statuses_allows_409() {
  const assertions: AssertionDefinition[] = [
    { type: 'network_request_success', value: '/api/auth/login', acceptStatuses: [200, 409] },
  ];
  const requests = [req('https://x/api/auth/login', 'POST', 409)];
  const [result] = await runAssertions(makeFakePage(), assertions, [], requests, '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, true, 'acceptStatuses=[200,409] should accept a 409');
  console.log('✓ acceptStatuses=[200,409] accepts a 409 response');
}

async function test_accept_statuses_still_rejects_500() {
  const assertions: AssertionDefinition[] = [
    { type: 'network_request_success', value: '/api/auth/login', acceptStatuses: [200, 409] },
  ];
  const requests = [req('https://x/api/auth/login', 'POST', 500)];
  const [result] = await runAssertions(makeFakePage(), assertions, [], requests, '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false, 'acceptStatuses=[200,409] should still reject a 500');
  console.log('✓ acceptStatuses=[200,409] still rejects an unlisted 500');
}

async function test_no_matches_fails_with_clear_error() {
  const assertions: AssertionDefinition[] = [{ type: 'network_request_success', value: '/api/never-called' }];
  const [result] = await runAssertions(makeFakePage(), assertions, [], [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false);
  assert.ok(result.error?.includes('No requests matching'), `error should say no requests matched, got: ${result.error}`);
  console.log('✓ zero matched requests fails with a "no requests matching" error');
}

// ─── no_console_errors / exclude ────────────────────────────────────────────

function log(text: string, source_url?: string, line?: number): ConsoleLine {
  return { type: 'error', text, timestamp: new Date().toISOString(), source_url, line };
}

async function test_no_console_errors_fails_by_default() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors' }];
  const logs = [log('Failed to load resource: 409')];
  const [result] = await runAssertions(makeFakePage(), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false);
  assert.ok(result.error?.includes('409'), `error should include the console text, got: ${result.error}`);
  assert.ok(result.fix_hint?.includes('exclude'), `fix_hint should mention exclude, got: ${result.fix_hint}`);
  console.log('✓ console error fails by default, error/fix_hint surface the text');
}

async function test_exclude_pattern_suppresses_matching_error() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors', exclude: ['409'] }];
  const logs = [log('Failed to load resource: 409'), log('Uncaught TypeError: real bug')];
  const [result] = await runAssertions(makeFakePage(), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false, 'the non-matching real error should still fail the assertion');
  assert.strictEqual((result.details as any).error_count, 1);
  assert.strictEqual((result.details as any).excluded_count, 1);
  console.log('✓ exclude pattern suppresses only the matching console error');
}

async function test_exclude_pattern_can_suppress_all_errors() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors', exclude: ['409'] }];
  const logs = [log('Failed to load resource: 409')];
  const [result] = await runAssertions(makeFakePage(), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, true, 'assertion should pass once all errors are excluded');
  console.log('✓ exclude pattern can suppress every console error, passing the assertion');
}

async function test_invalid_exclude_pattern_fails_clearly() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors', exclude: ['('] }];
  const [result] = await runAssertions(makeFakePage(), assertions, [log('boom')], [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false);
  assert.ok(result.error?.includes('Invalid exclude pattern'), `error should flag the bad pattern, got: ${result.error}`);
  console.log('✓ an invalid exclude regex fails the assertion with a clear error');
}

async function test_console_error_flags_third_party_source() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors' }];
  const logs = [log('Uncaught TypeError: x is undefined', 'https://cdn.thirdparty.com/widget.js', 42)];
  const [result] = await runAssertions(makeFakePage({ url: 'https://example.com/' }), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false);
  assert.strictEqual((result.details as any).third_party, true, 'error from a different origin should be flagged third_party');
  assert.strictEqual((result.details as any).source_url, 'https://cdn.thirdparty.com/widget.js');
  assert.ok(result.error?.includes('widget.js:42'), `error should include source location, got: ${result.error}`);
  assert.ok(result.fix_hint?.includes('third-party'), `fix_hint should call out third-party origin, got: ${result.fix_hint}`);
  console.log('✓ a console error from a different origin is flagged third_party with its source location');
}

async function test_console_error_same_origin_not_flagged_third_party() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors' }];
  const logs = [log('Uncaught ReferenceError: foo is not defined', 'https://example.com/app.js', 10)];
  const [result] = await runAssertions(makeFakePage({ url: 'https://example.com/' }), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false);
  assert.strictEqual((result.details as any).third_party, false, 'error from the same origin should not be flagged third_party');
  assert.ok(!result.fix_hint?.includes('third-party'), `fix_hint should not mention third-party for same-origin errors, got: ${result.fix_hint}`);
  console.log('✓ a console error from the page\'s own origin is not flagged third_party');
}

async function test_console_error_fix_hint_suggests_pasteable_exclude() {
  const assertions: AssertionDefinition[] = [{ type: 'no_console_errors' }];
  const logs = [log('Failed to load resource: the server responded with a status of 409 ()')];
  const [result] = await runAssertions(makeFakePage(), assertions, logs, [], '/tmp', 'exec', 'strict', '');
  const suggested = (result.details as any).suggested_exclude as string;
  assert.ok(suggested, 'details.suggested_exclude should be set');
  assert.ok(result.fix_hint?.includes(suggested), `fix_hint should embed the suggested exclude pattern, got: ${result.fix_hint}`);
  // The suggested pattern must actually work if pasted into `exclude` as-is.
  assert.ok(new RegExp(suggested).test(logs[0].text), 'suggested_exclude should match the original error text as a regex');
  console.log('✓ fix_hint embeds a suggested_exclude pattern that is valid and matches the error');
}

// ─── text_visible / selector scoping ────────────────────────────────────────

// Chainable fake locator: getByText → filter({visible}) → first → waitFor.
function textLocator(visibleMatches: number): any {
  const l: any = {
    getByText: (_t: string, _o?: unknown) => l,
    filter: (_o?: unknown) => l,
    first: () => l,
    waitFor: async () => {
      if (!visibleMatches) throw Object.assign(new Error('Not visible'), { name: 'TimeoutError' });
    },
  };
  return l;
}

function makeTextPage(opts: { globalVisible: number; scoped?: Record<string, number> }) {
  const locatorCalls: string[] = [];
  const page = {
    url: () => 'https://example.com/',
    title: async () => '',
    getByText: (_t: string, _o?: unknown) => textLocator(opts.globalVisible),
    locator: (sel: string) => {
      locatorCalls.push(sel);
      return textLocator(opts.scoped?.[sel] ?? 0);
    },
    screenshot: async (_o?: unknown) => Buffer.from(''),
  } as any;
  return { page, locatorCalls };
}

async function test_text_visible_passes_when_any_match_visible() {
  // Duplicated text on the page (e.g. a card title and a caption): the chain
  // must not depend on a unique match — one visible occurrence passes.
  const { page } = makeTextPage({ globalVisible: 1 });
  const assertions: AssertionDefinition[] = [{ type: 'text_visible', value: 'Total Declarations' }];
  const [result] = await runAssertions(page, assertions, [], [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, true, 'one visible match among duplicates should pass');
  console.log('✓ unscoped text_visible passes when any match is visible');
}

async function test_text_visible_scoped_searches_inside_selector() {
  const { page, locatorCalls } = makeTextPage({ globalVisible: 0, scoped: { '.stats-card': 1 } });
  const assertions: AssertionDefinition[] = [
    { type: 'text_visible', value: 'Total Declarations', selector: '.stats-card' },
  ];
  const [result] = await runAssertions(page, assertions, [], [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, true, 'text visible inside the scope should pass');
  assert.ok(locatorCalls.includes('.stats-card'), `should scope via page.locator, got calls: ${locatorCalls}`);
  console.log('✓ text_visible with selector scopes the search to that element');
}

async function test_text_visible_scoped_fails_when_absent_in_scope() {
  // Text is visible elsewhere on the page but not inside the scope.
  const { page } = makeTextPage({ globalVisible: 1, scoped: { '.stats-card': 0 } });
  const assertions: AssertionDefinition[] = [
    { type: 'text_visible', value: 'Total Declarations', selector: '.stats-card' },
  ];
  const [result] = await runAssertions(page, assertions, [], [], '/tmp', 'exec', 'strict', '');
  assert.strictEqual(result.passed, false, 'text outside the scope should not satisfy a scoped assertion');
  assert.strictEqual(result.failure_type, 'text_mismatch');
  assert.strictEqual((result.details as any).scope, '.stats-card', 'details should carry the scope');
  assert.ok(result.fix_hint?.includes('selector'), `fix_hint should mention selector scoping, got: ${result.fix_hint}`);
  console.log('✓ scoped text_visible fails when the text is only visible outside the scope');
}

async function test_waits_for_visibility_with_assertion_deadlines() {
  const waits: unknown[] = [];
  const locator = textLocator(1);
  locator.waitFor = async (options: unknown) => { waits.push(options); };
  const page = { ...makeFakePage(), locator: () => locator, getByText: () => locator };
  const results = await runAssertions(page, [
    { type: 'selector_visible', selector: '#receipt', timeout: 1200 },
    { type: 'text_visible', value: 'Order confirmed', timeout: 2300 },
  ], [], [], '/tmp', 'exec');
  assert.deepStrictEqual(waits, [
    { state: 'visible', timeout: 1200 },
    { state: 'visible', timeout: 2300 },
  ]);
  assert.ok(results.every(r => r.passed));
}

async function test_visibility_deadline_preserves_selector_diagnostics() {
  for (const matches of [0, 1]) {
    const page = makeFakePage();
    page.locator = () => ({ ...textLocator(0), count: async () => matches });
    const [result] = await runAssertions(page, [
      { type: 'selector_visible', selector: '#receipt' },
    ], [], [], '/tmp', 'exec');
    assert.strictEqual(result.failure_type, matches ? 'selector_not_visible' : 'selector_not_found');
    assert.strictEqual(result.details?.matches, matches);
  }
}

// ─── Runner ───────────────────────────────────────────────────────────────────

const tests: Array<{ name: string; fn: () => Promise<void> }> = [
  { name: 'visibility deadlines', fn: test_waits_for_visibility_with_assertion_deadlines },
  { name: 'visibility diagnostics', fn: test_visibility_deadline_preserves_selector_diagnostics },
  { name: 'test_default_range_rejects_409', fn: test_default_range_rejects_409 },
  { name: 'test_accept_statuses_allows_409', fn: test_accept_statuses_allows_409 },
  { name: 'test_accept_statuses_still_rejects_500', fn: test_accept_statuses_still_rejects_500 },
  { name: 'test_no_matches_fails_with_clear_error', fn: test_no_matches_fails_with_clear_error },
  { name: 'test_no_console_errors_fails_by_default', fn: test_no_console_errors_fails_by_default },
  { name: 'test_exclude_pattern_suppresses_matching_error', fn: test_exclude_pattern_suppresses_matching_error },
  { name: 'test_exclude_pattern_can_suppress_all_errors', fn: test_exclude_pattern_can_suppress_all_errors },
  { name: 'test_invalid_exclude_pattern_fails_clearly', fn: test_invalid_exclude_pattern_fails_clearly },
  { name: 'test_console_error_flags_third_party_source', fn: test_console_error_flags_third_party_source },
  { name: 'test_console_error_same_origin_not_flagged_third_party', fn: test_console_error_same_origin_not_flagged_third_party },
  { name: 'test_console_error_fix_hint_suggests_pasteable_exclude', fn: test_console_error_fix_hint_suggests_pasteable_exclude },
  { name: 'test_text_visible_passes_when_any_match_visible', fn: test_text_visible_passes_when_any_match_visible },
  { name: 'test_text_visible_scoped_searches_inside_selector', fn: test_text_visible_scoped_searches_inside_selector },
  { name: 'test_text_visible_scoped_fails_when_absent_in_scope', fn: test_text_visible_scoped_fails_when_absent_in_scope },
];

(async () => {
  console.log('\nRunning assertion-options tests...\n');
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
