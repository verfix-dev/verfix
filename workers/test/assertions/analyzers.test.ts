/**
 * Unit tests for the failure-analyzer pipeline (workers/src/assertions/analyzers.ts)
 * and its first analyzer, stale_session (formerly appendStaleStateHint).
 *
 * The pipeline runs deterministic analyzers over evidence the run already
 * captured and emits typed findings; the top finding is also rendered into
 * fix_hint. stale_session context: when a restored `useState` session has been
 * invalidated server-side (single-use refresh token consumed, expiry,
 * server-side logout), the app silently 401s on its auth/refresh call and
 * redirects to login — surfacing as a bare selector_not_found/
 * selector_not_visible/url_mismatch/timeout with no clue the saved session was
 * the real cause. No new failure `type` is introduced (taxonomy frozen).
 *
 * Run with: ts-node test/assertions/analyzers.test.ts
 */

import assert from 'assert';
import { appendTopFinding, EvidenceBundle, isThirdPartySource, runAnalyzers } from '../../src/assertions/analyzers';
import { FailureType, NetworkRequest } from '../../src/assertions/types';
import { OverlayFact, PageState } from '../../src/artifacts/page-state';

function req(overrides: Partial<NetworkRequest>): NetworkRequest {
  return {
    url: 'https://example.com/',
    method: 'GET',
    status: 200,
    timing_ms: 10,
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

function bundle(overrides: Partial<EvidenceBundle> & { failure_type: FailureType }): EvidenceBundle {
  return {
    console_logs: [],
    network_requests: [],
    ...overrides,
  };
}

const BASE_HINT = 'Selector "#dashboard" not found in DOM. Add a stable data-testid or update the selector.';

// ─── Positive case: stale/rejected restored session ─────────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: true,
    network_requests: [
      req({ url: 'http://localhost:3000/api/auth/refresh?token=secret', method: 'POST', status: 401 }),
    ],
  }));
  assert.strictEqual(findings.length, 1, 'expected exactly one finding');
  assert.strictEqual(findings[0].code, 'stale_session');
  assert.deepStrictEqual(findings[0].evidence, {
    status: 401,
    method: 'POST',
    url: 'http://localhost:3000/api/auth/refresh',
  });

  const hint = appendTopFinding(BASE_HINT, findings);
  assert.ok(hint.startsWith(BASE_HINT), 'original hint should be preserved as a prefix');
  assert.ok(
    hint.includes('Note: a saved session state was restored for this flow and the server returned 401 on POST http://localhost:3000/api/auth/refresh'),
    `expected stale-state note in hint, got: ${hint}`,
  );
  assert.ok(hint.includes('--fresh-state'), 'hint should mention the --fresh-state escape hatch');
  assert.ok(!hint.includes('token=secret'), 'query string (and its token) must not leak into the hint');
  assert.ok(!hint.includes('?'), 'URL in hint should be truncated to origin+pathname, no query string');
  console.log('PASS: stale_session finding emitted and rendered with query string stripped');
}

// Incidental 401s and successful retries should not displace stronger findings.
{
  const analyze = (...network_requests: NetworkRequest[]) => runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: true,
    page_url: 'https://app.example.com/',
    network_requests,
  }));
  for (const url of [
    'https://auth.example.com/products',
    'https://api.example.com/authors',
    'https://app.example.com/cart?token=secret',
    'https://metrics.vendor.net/session',
    'invalid/auth/session',
  ]) {
    assert.deepStrictEqual(analyze(req({ url, status: 401 })), [], url);
  }

  const url = 'https://api.example.com/oauth2/token';
  const rejected = req({ url: url + '?token=old', method: 'POST', status: 403 });
  const success = req({ url: url + '?token=new', method: 'POST', status: 204 });
  assert.deepStrictEqual(analyze(rejected, success), []);
  assert.strictEqual(analyze(success, rejected)[0].evidence.url, url);
  assert.strictEqual(analyze(rejected, { ...success, method: 'GET' })[0].code, 'stale_session');
  assert.strictEqual(analyze(rejected, { ...success, url: 'https://api.example.com/session' })[0].code, 'stale_session');
  console.log('PASS: stale_session ignores incidental denials and recovered endpoints');
}

// ─── Negative case: state_restored false ─────────────────────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: false,
    network_requests: [req({ url: 'http://localhost:3000/api/auth/refresh', method: 'POST', status: 401 })],
  }));
  assert.strictEqual(findings.length, 0, 'no state restored -> no findings');
  console.log('PASS: state_restored=false yields no findings');
}

// ─── Negative case: state_restored undefined (top-level/default assertions) ──
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    network_requests: [req({ url: 'http://localhost:3000/api/auth/refresh', method: 'POST', status: 401 })],
  }));
  assert.strictEqual(findings.length, 0, 'state_restored=undefined -> no findings');
  console.log('PASS: state_restored=undefined yields no findings');
}

// ─── Negative case: no auth-ish 4xx in network log ───────────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: true,
    network_requests: [
      req({ url: 'http://localhost:3000/api/products', method: 'GET', status: 500 }),
      req({ url: 'http://localhost:3000/api/checkout', method: 'POST', status: 403 }), // 403 but not auth-ish URL
    ],
  }));
  assert.strictEqual(findings.length, 0, 'no matching auth-ish 401/403 -> no findings');
  console.log('PASS: no auth-ish failing request yields no findings');
}

// ─── Negative case: failure type not in the eligible set ────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'text_mismatch',
    state_restored: true,
    network_requests: [req({ url: 'http://localhost:3000/api/auth/session', method: 'GET', status: 401 })],
  }));
  assert.strictEqual(findings.length, 0, 'text_mismatch failure type -> no findings');
  console.log('PASS: ineligible failure type (text_mismatch) yields no findings');
}

// ─── Positive case: 403 on a token-ish endpoint, selector_not_visible ────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_visible',
    state_restored: true,
    network_requests: [req({ url: 'https://api.example.com/oauth/token', method: 'POST', status: 403 })],
  }));
  const hint = appendTopFinding(BASE_HINT, findings);
  assert.ok(hint.includes('returned 403 on POST https://api.example.com/oauth/token'), `expected 403 oauth note, got: ${hint}`);
  console.log('PASS: 403 on oauth-ish endpoint emits finding for selector_not_visible');
}

// ─── Pipeline: empty findings leave the hint untouched ───────────────────────
{
  assert.strictEqual(appendTopFinding(BASE_HINT, []), BASE_HINT, 'no findings -> hint unchanged');
  console.log('PASS: appendTopFinding with no findings leaves hint unchanged');
}

// ─── prior_console_errors: earlier errors correlate to a later failure ───────
import { ConsoleLine } from '../../src/assertions/types';

function line(overrides: Partial<ConsoleLine>): ConsoleLine {
  return { type: 'error', text: 'boom', timestamp: new Date().toISOString(), ...overrides };
}

{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    console_logs: [
      line({ text: 'Session validation failed: TypeError: Failed to fetch', source_url: 'http://localhost:3000/app.js', line: 42 }),
      line({ type: 'warning', text: 'deprecated API' }), // warnings never count
    ],
  }));
  assert.strictEqual(findings.length, 1);
  assert.strictEqual(findings[0].code, 'prior_console_errors');
  assert.strictEqual((findings[0].evidence as any).error_count, 1);
  const hint = appendTopFinding(BASE_HINT, findings);
  assert.ok(hint.includes('1 console error(s) occurred earlier in this run and may be related'), `got: ${hint}`);
  assert.ok(hint.includes('Session validation failed: TypeError: Failed to fetch'), 'first error text inlined');
  assert.ok(hint.includes('at http://localhost:3000/app.js:42'), 'source location included');
  assert.ok(hint.includes('verfix show --console'), 'points at the full log');
  console.log('PASS: prior console errors emit a correlation finding with the first error inlined');
}

// ─── prior_console_errors: user excludes are honored ────────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    console_exclude_patterns: ['Failed to fetch', '\\[invalid regex'],
    console_logs: [line({ text: 'Session validation failed: TypeError: Failed to fetch' })],
  }));
  assert.strictEqual(findings.length, 0, 'excluded error must not resurface as a finding');
  console.log('PASS: excluded console errors do not resurface (invalid patterns skipped safely)');
}

// ─── prior_console_errors: console_error failures skip the analyzer ─────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'console_error',
    console_logs: [line({ text: 'boom' })],
  }));
  assert.strictEqual(findings.length, 0, 'console_error failure -> errors are already the headline');
  console.log('PASS: console_error failure type skips prior_console_errors');
}

// ─── prior_console_errors: silent with no errors ─────────────────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'timeout',
    console_logs: [line({ type: 'log', text: 'all fine' })],
  }));
  assert.strictEqual(findings.length, 0, 'no error-level lines -> no finding');
  console.log('PASS: no console errors yields no finding');
}

// ─── prior_console_errors: gated to UI-shaped failure types ─────────────────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'network_failure',
    console_logs: [line({ text: 'boom' })],
  }));
  assert.strictEqual(findings.length, 0, 'network_failure already names its cause — no correlation noise');
  console.log('PASS: non-UI failure types (network_failure) skip prior_console_errors');
}

// ─── isThirdPartySource: multi-service apps are first-party ─────────────────
{
  // Own API on a different port — the multi-repo/scaled-project case.
  assert.strictEqual(isThirdPartySource('http://localhost:3000/app', 'http://localhost:3611/api/session'), false);
  assert.strictEqual(isThirdPartySource('http://127.0.0.1:3000/', 'http://localhost:8080/api.js'), false);
  // Sibling subdomains of one registrable domain.
  assert.strictEqual(isThirdPartySource('https://app.example.com/', 'https://api.example.com/v1/auth.js'), false);
  // Genuinely different sites.
  assert.strictEqual(isThirdPartySource('https://app.example.com/', 'https://cdn.vendor.com/widget.js'), true);
  assert.strictEqual(isThirdPartySource('http://localhost:3000/', 'https://www.google-analytics.com/ga.js'), true);
  // Unknown inputs are never claimed third-party.
  assert.strictEqual(isThirdPartySource(undefined, 'https://cdn.vendor.com/x.js'), false);
  assert.strictEqual(isThirdPartySource('http://localhost:3000/', undefined), false);
  console.log('PASS: isThirdPartySource — ports/loopback/subdomains first-party, real vendors third-party');
}

// ─── prior_console_errors: own API on another port stays "may be related" ───
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    page_url: 'http://localhost:3000/dashboard',
    console_logs: [line({ text: 'Failed to fetch', source_url: 'http://localhost:3611/api/client.js' })],
  }));
  assert.strictEqual(findings.length, 1);
  assert.ok(findings[0].summary.includes('may be related'), 'different port on localhost must not be de-ranked');
  assert.strictEqual((findings[0].evidence as any).third_party_count, 0);
  console.log('PASS: own API on a different port is first-party (not de-ranked)');
}

// ─── prior_console_errors: all-third-party errors get de-ranked language ────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    page_url: 'https://app.example.com/dashboard',
    console_logs: [
      line({ text: 'vendor widget exploded', source_url: 'https://cdn.vendor.com/widget.js' }),
      line({ text: 'analytics blocked', source_url: 'https://www.google-analytics.com/ga.js' }),
    ],
  }));
  assert.strictEqual(findings.length, 1);
  assert.ok(findings[0].summary.includes('third-party scripts'), `expected de-ranked language, got: ${findings[0].summary}`);
  assert.ok(findings[0].summary.includes('likely unrelated to your app code'), 'hypothesis stays honest');
  assert.strictEqual((findings[0].evidence as any).third_party_count, 2);
  console.log('PASS: all-third-party errors use de-ranked language');
}

// ─── prior_console_errors: mixed — first-party error is the one inlined ─────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'text_mismatch',
    page_url: 'https://app.example.com/',
    console_logs: [
      line({ text: 'vendor noise', source_url: 'https://cdn.vendor.com/widget.js' }),
      line({ text: 'Session validation failed', source_url: 'https://api.example.com/session.js' }),
    ],
  }));
  assert.strictEqual(findings.length, 1);
  assert.ok(findings[0].summary.includes('Session validation failed'), 'first-party error outranks earlier vendor noise');
  assert.ok(findings[0].summary.includes('may be related'));
  assert.strictEqual((findings[0].evidence as any).third_party_count, 1);
  console.log('PASS: mixed sources inline the first first-party error');
}

// ─── blocking_overlay: an open dialog/overlay at failure time ───────────────

function dialog(overrides: Partial<OverlayFact>): OverlayFact {
  return { kind: 'dialog', selector: 'div#modal', name: 'Welcome to Cleara', viewport_coverage: 1, ...overrides };
}

function pageState(open_dialogs: OverlayFact[]): PageState {
  return {
    url: 'http://localhost:3000/checkout',
    title: 'Checkout',
    open_dialogs,
    visible_elements: [],
    visible_elements_truncated: false,
    prior_console_errors: 0,
    prior_failed_requests: 0,
  };
}

// Positive case, once per trigger failure type.
for (const failure_type of ['selector_not_found', 'selector_not_visible', 'timeout'] as FailureType[]) {
  const findings = runAnalyzers(bundle({
    failure_type,
    page_state: pageState([dialog({})]),
  }));
  assert.strictEqual(findings.length, 1, `expected a blocking_overlay finding for ${failure_type}`);
  assert.strictEqual(findings[0].code, 'blocking_overlay');
  assert.ok(findings[0].summary.includes('Welcome to Cleara'), `overlay name should land in the summary, got: ${findings[0].summary}`);
  assert.ok(findings[0].summary.includes('100%'), `coverage should be rendered as a percentage, got: ${findings[0].summary}`);
  const hint = appendTopFinding(BASE_HINT, findings);
  assert.ok(hint.includes('Welcome to Cleara'), 'fix_hint carries the overlay name');
  assert.ok(hint.includes('verfix show --dom'), 'fix_hint points at the DOM inspection command');
  console.log(`PASS: blocking_overlay finding emitted for ${failure_type} with overlay name in summary`);
}

// A full-viewport `kind: 'overlay'` fact always qualifies (no name — falls
// back to the selector descriptor).
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    page_state: pageState([{ kind: 'overlay', selector: 'div.cookie-wall', name: '', viewport_coverage: 0.95 }]),
  }));
  assert.strictEqual(findings.length, 1);
  assert.ok(findings[0].summary.includes('div.cookie-wall'), `unnamed overlay should fall back to its selector, got: ${findings[0].summary}`);
  assert.ok(findings[0].summary.includes('95%'));
  console.log('PASS: unnamed kind:overlay fact falls back to its selector descriptor');
}

// Negative: page_state absent entirely.
{
  const findings = runAnalyzers(bundle({ failure_type: 'selector_not_found' }));
  assert.strictEqual(findings.length, 0, 'no page_state -> no findings');
  console.log('PASS: absent page_state yields no blocking_overlay finding');
}

// Negative: page_state present but no open dialogs.
{
  const findings = runAnalyzers(bundle({
    failure_type: 'timeout',
    page_state: pageState([]),
  }));
  assert.strictEqual(findings.length, 0, 'empty open_dialogs -> no findings');
  console.log('PASS: empty open_dialogs yields no blocking_overlay finding');
}

// Negative: failure type not in the trigger set.
for (const failure_type of ['console_error', 'network_failure'] as FailureType[]) {
  const findings = runAnalyzers(bundle({
    failure_type,
    page_state: pageState([dialog({})]),
  }));
  assert.strictEqual(findings.length, 0, `${failure_type} is not a trigger type -> no findings`);
  console.log(`PASS: ${failure_type} failure type skips blocking_overlay despite an open dialog`);
}

// Negative: precision over recall — a small role=dialog toast must stay silent.
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    page_state: pageState([dialog({ name: 'Saved!', viewport_coverage: 0.05 })]),
  }));
  assert.strictEqual(findings.length, 0, 'a tiny dialog (5% coverage) must not qualify as blocking');
  console.log('PASS: small kind:dialog fact below the coverage threshold stays silent');
}

// Ranking: stale_session still outranks blocking_overlay when both fire.
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: true,
    network_requests: [req({ url: 'http://localhost:3000/api/auth/refresh', method: 'POST', status: 401 })],
    page_state: pageState([dialog({})]),
  }));
  assert.strictEqual(findings.length, 2, 'both analyzers fire');
  assert.strictEqual(findings[0].code, 'stale_session', 'root-cause analyzer still ranks first');
  assert.strictEqual(findings[1].code, 'blocking_overlay');
  console.log('PASS: stale_session outranks blocking_overlay when both fire');
}

// Ranking: blocking_overlay outranks prior_console_errors.
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    page_state: pageState([dialog({})]),
    console_logs: [line({ text: 'Failed to fetch' })],
  }));
  assert.strictEqual(findings.length, 2, 'both analyzers fire');
  assert.strictEqual(findings[0].code, 'blocking_overlay', 'proximate cause outranks the broader correlation');
  assert.strictEqual(findings[1].code, 'prior_console_errors');
  console.log('PASS: blocking_overlay outranks prior_console_errors');
}

// ─── Ordering: stale_session outranks prior_console_errors in fix_hint ──────
{
  const findings = runAnalyzers(bundle({
    failure_type: 'selector_not_found',
    state_restored: true,
    network_requests: [req({ url: 'http://localhost:3000/api/auth/refresh', method: 'POST', status: 401 })],
    console_logs: [line({ text: 'Failed to fetch' })],
  }));
  assert.strictEqual(findings.length, 2, 'both analyzers fire');
  assert.strictEqual(findings[0].code, 'stale_session', 'root-cause analyzer ranks first');
  assert.strictEqual(findings[1].code, 'prior_console_errors');
  const hint = appendTopFinding(BASE_HINT, findings);
  assert.ok(hint.includes('saved session state'), 'fix_hint renders the top (stale_session) finding');
  console.log('PASS: stale_session outranks prior_console_errors; both present in findings[]');
}

// ─── inferFailureTypeFromCrash: step-crash → taxonomy classification ─────────
import { inferFailureTypeFromCrash } from '../../src/assertions/analyzers';

{
  // Engine-prefixed messages from waitForTarget keep their explicit type.
  assert.strictEqual(
    inferFailureTypeFromCrash('selector_not_found: click target {"selector":"#nope"} did not match any element in the DOM within 5000ms'),
    'selector_not_found',
  );
  assert.strictEqual(
    inferFailureTypeFromCrash('selector_not_visible: click target {"selector":"#hidden"} matches 1 element(s) but none became visible within 5000ms'),
    'selector_not_visible',
  );

  // Occluded click (issue #88): the element resolved but the click was blocked
  // by an overlay. Playwright's call log contains BOTH "waiting for locator"
  // and the actionability text — the actionability signal must win.
  const occludedClick = [
    'locator.click: Timeout 5000ms exceeded.',
    'Call log:',
    "  - waiting for locator('#checkout-button')",
    '  -   locator resolved to <button id="checkout-button">Checkout</button>',
    '  - attempting click action',
    '  -   waiting for element to be visible, enabled and stable',
    '  -   element is visible, enabled and stable',
    '  -   <div class="modal-backdrop">…</div> intercepts pointer events',
    '  - retrying click action',
  ].join('\n');
  assert.strictEqual(inferFailureTypeFromCrash(occludedClick), 'selector_not_visible');

  // Older-engine raw locator wait with no resolution: still a selector miss.
  assert.strictEqual(
    inferFailureTypeFromCrash("Timeout 5000ms exceeded.\nCall log:\n  - waiting for locator('#gone')"),
    'selector_not_found',
  );

  // Non-locator waits stay timeouts; everything else stays generic.
  assert.strictEqual(inferFailureTypeFromCrash('page.waitForURL: Timeout 5000ms exceeded waiting for navigation'), 'timeout');
  assert.strictEqual(inferFailureTypeFromCrash('boom'), 'assertion_failed');
  console.log('PASS: inferFailureTypeFromCrash — occluded clicks classify as selector_not_visible, plain misses as selector_not_found');
}

console.log('\nAll analyzer tests passed.');
