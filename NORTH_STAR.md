# Verfix product vision

**Make it effortless for developers and their AI agents to understand a project’s user journeys, verify the effects of a change and see what remains untested.**

A developer should be able to hand a task to a new agent without explaining the application from scratch. The agent should know which user flows matter, what evidence already exists, and what still needs checking. A developer working alone should get the same answers.

## Where Verfix could help

When a developer asks “Can customers still submit an order after reopening a draft?”, locating the save handler is only the first step. Verfix should point to the test that reopens the draft, the specific outcome it checks and the evidence from the relevant revision. If the test ends before submission, the answer must say so.

The [competitive and architecture review](https://github.com/verfix-dev/verfix/issues/138) will test whether existing tools already answer that question. Prefer integrating with a maintained source index over building one if it meets the project's privacy and reliability needs. A journey map earns its place only if it helps people reach a correct answer faster.

## Today, next and target

| Stage | What a developer can expect |
| --- | --- |
| Today on main | Run configured Verfix flows locally and inspect failures. The [CLI 0.5.0 candidate](https://github.com/verfix-dev/verfix/pull/135) adds offline analysis of an existing Playwright JSON report. |
| Next | Pilot the analyzer on three independent projects. Measure setup effort, correct diagnoses and repeat use and compare alternatives before deciding whether to prototype a graph. |
| Target | Understand which journeys a change could affect, verify relevant outcomes and show the gaps in one workflow. |

## Why Verfix

- **Source guard.** During a verification run, warn about or block project source changes under the configured policy so a reviewer can inspect unexpected edits.
- **Stable failure types.** Agents can route failures and use the accompanying evidence and fix hints across runs.
- **Deterministic local replay.** Developers can repeat strict checks on their own machines without an AI key or hosted runner.

## The Journey Graph proposal

The [first experiment](https://github.com/verfix-dev/verfix/issues/137) would connect one feature to its ordered actions, prerequisites, tests, assertions and recorded outcomes. Start from existing Playwright tests. Build a disposable local index and use it for two views.

- **Developer view.** Select a feature on an offline map to see its paths, inspect an assertion in the source and find missing checks.
- **Agent view.** Ask which test exercises draft recovery. Return the relevant steps, source locations, supporting evidence and unresolved branches.

Each link records its origin and source revision. Distinguish declared expectations, observed events and inferred relationships. A passing test only supports the outcomes it actually checked. Mark stale links when a test or route changes. Leave undiscovered paths unknown.

## What this should feel like

A developer says, “I changed how drafts are saved. Check that customers can still finish an order.”

Verfix finds the existing Playwright tests. It connects saving a draft to leaving the page, reopening the order and submitting it. It shows where each connection came from, runs the relevant checks in the configured test environment and gives the developer and agent the same result.

> **Draft recovery failed.** The customer entered three items. Save returned 200. After reopening, the order contained two items.
>
> **Next check** — compare item counts immediately before saving and after reopening. If the save boundary is unobserved, report that gap. A 200 response alone cannot locate the loss.
>
> **Still unverified** — submission after recovery and guest checkout. No guest fixture was available.

After a fix, Verfix repeats the same check with fresh data and retains both results. The next agent can recover the journey from the project without replaying the entire investigation.

This example needs an instrumented test. With permission, keep only the assertion outcome, source revision, route template, status code and allowlisted aggregate counts. Exclude credentials, field values, request and response bodies and raw traces from the graph. If data policy prohibits counts, record only whether the assertion passed. The 0.5.0 report reader cannot reconstruct these observations or verify a fix.

## How Verfix earns project knowledge

1. **Start with what the team owns.** Discover existing tests, configuration, routes and recorded steps. Keep the original Playwright suite, fixtures and CI verdict. Offer one obvious starting action with no required plugin, hosted service, AI key or second test format.
2. **Connect actions to outcomes.** For each journey, show the user goal, prerequisites, actions, expected outcomes and supporting evidence. Link each fact to a test, assertion, requirement or observed run. Label inferred relationships. An observed result alone cannot define correct behaviour.
3. **Remember only useful context.** Keep a small, inspectable local index with source revisions. Refresh stale links when tests or routes change. Rebuild from source if deleted. Exclude credentials, field contents and raw traces by default.
4. **Verify with appropriate scope.** Explain why a change may affect a journey. Recommend broader testing when links are weak. Preserve required CI checks. In projects without tests, offer an exploratory smoke check and identify which outcomes still need confirmation.
5. **Explain the result once.** Show what passed, what failed, what was skipped or blocked and what remains unknown. Give a specific next step with a pointer to the evidence. Expose the same facts as structured output for agents.

## What we protect

- Keep strict replay deterministic and local. Preserve the source guard, stable failure types, original failures and existing workflows.
- Never silently weaken an assertion or treat an inferred expectation as an approved requirement. Keep repair proposals reviewable and verify accepted changes with the original check.
- Respect the developer's execution boundary. Reading a report never launches a project. Running project code, submitting forms and changing data require an appropriate test environment and authorization.
- Keep complexity inside Verfix. Remove steps before adding commands. Skills and MCP are optional ways to access the same capabilities.

## How we know it helps

**Primary measure** — time from a fresh checkout of a runnable Playwright project to a correct, actionable result. Aim for under five minutes without app edits, manual journey mapping or new test configuration. Count setup time and failed attempts. A green run with no relevant assertions does not qualify.

Compare with the same project and agent using Playwright alone. Record time to a verified fix, manual interventions, missed journeys, incorrect diagnoses and repeat use. Test deliberately broken cases. Publish the number of trials and every false pass. A missed seeded defect blocks a claim of improved reliability.

## How we get there

The [roadmap](ROADMAP.md) records release scope. The [execution checklist](https://github.com/verfix-dev/verfix/issues/122) tracks the next experiment, cuts and decision criteria. Keep one active product priority at a time.

The [previous strategy review](https://github.com/verfix-dev/verfix/blob/b1286b19c96bba78659536988912ac3e3c27d1af/NORTH_STAR.md) remains available for historical context.
