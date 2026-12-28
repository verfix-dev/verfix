# Verfix roadmap

**Make one repeated browser check trustworthy enough that a team uses it on its next PR.** Keep Playwright for execution and exploration. Add evidence that a specific user outcome occurred, not another way to drive a browser.

Baseline: CLI 0.4.1, engine 0.2.1. Strict local replay, traces, typed diagnostics, source-change warnings, framework detection and [eight repair fixtures](./benchmark/README.md) exist. Those fixtures measure agent repair, not defect detection or superiority over MCP. [Historical field reviews](./FIELD_REVIEWS.md) are input, not the active queue.

## Now: one app and three pilot teams (weeks 1–2)

**Field testing:** [Run the real TiddlyWiki suite](./testbed/real/README.md) and [triage local issues](./testbed/real/TEAM.md). Next: add explicit, narrowly scoped browser confirmation for deletion, verify server readback, and measure cold-start overhead. Keep unsupported probes visible outside the green gate.

Run the [checkout lab](./testbed/lab/README.md) and the [user pilot](./GROWTH.md) in parallel. Do not wait for a launch to start recruiting.

- [x] Compare a fixed strict flow against an independent order ledger, including broken variants, in CI.
- [x] Reproduce delayed receipts, wait for visibility without repeating checkout, and retain the failure taxonomy.
- [x] Demonstrate why receipt-only verification misses duplicate orders; check order history in the gate.
- [ ] Next experiment: render history after the receipt. Make count checks wait up to their deadline, then test both late correct and persistently wrong counts. Do not hide this with sleeps.
- [ ] Recruit three external teams using coding agents on Next.js/Vite. Pair on one real bug each. Record setup time, manual fallback and verdicts before/after the fix.
- [ ] Fix the website quickstart: create the flow before running it. Link the pilot guide and feedback form once merged.

**Exit:** six lab cases agree with ground truth; three external teams demonstrate a failing and passing version with unchanged checks; two reuse a check independently on another change within seven days. These are goals, not adoption claims. If reuse stalls, interview the teams before expanding scope.

## Next: trust and measurement (weeks 3–6)

1. Separate page health from verified outcomes. Design an additive verdict for missing evidence; an incomplete required journey must not pass a gate. Preserve existing smoke workflows and document migration.
2. Add delayed URL and network cases, then flow-scoped evidence and fresh contexts for independent journeys. Verify that a prior request cannot satisfy a later flow. Keep shared sessions explicit.
3. Compare required checks against a trusted base in CI. Flag removed or weakened checks separately from legitimate source fixes. Test config-only edits and HEAD changes.
4. Repeat matched good/bad cases with the same browser, starting data and outcome requirements across Verfix, Playwright Test and an agent using MCP/CLI. Report raw counts, version, repetitions, setup vs rerun cost, median/p95 time and actual token usage. Include infrastructure errors separately.

**Exit:** publish a reproducible comparison with no observed critical false passes in the gated set, disclose misses and sample sizes, and confirm the top pilot blocker on an external app. Do not equate one green run with a flake-rate estimate.

## Later: integrate before expanding (weeks 7–12, conditional)

- If teams already have suites, pilot a Playwright reporter that normalizes failures without rewriting tests. If their blocker is PR review, prioritize a GitHub Action with a concise verdict and private evidence links instead.
- Expose high-level run/show/probe operations through MCP only if CLI access blocks adoption.
- Trial change-based flow selection in shadow mode against full runs. Unknown impact runs the full suite. Track missed regressions alongside time saved.

**Exit:** a pilot team independently gates a real PR and can explain the evidence. Only expand selection after comparison against full runs.

## Weekly decisions

Review false passes first, then false failures, onboarding blockers, diagnosis quality and runtime. Pick one gap, add a failing example, fix it, rerun the full lab, then ask the original reporter to confirm. Track [agent repair](./benchmark/results/README.md) separately. Keep one config schema, stable failure codes and a local default without AI keys. Defer hosted infrastructure, new AI modes and browser parity until demonstrated demand.
