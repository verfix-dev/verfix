# Shared engineering memory

These notes record observations, not live issue status. Resolve current work from GitHub when available. New sessions see only files on their chosen revision, not another session's scratch directory.

## Evidence from [PR #94](https://github.com/verfix-dev/verfix/pull/94)

- **Missed duplicate order:** HTTP success and a correct receipt coexisted with two writes. Compare order history and an independent ledger. Reproduce with `npm run lab -- --receipt-only` (expected exit 1), then `npm run lab -- duplicate` (expected agreement).
- **Delayed receipt:** a visibility snapshot ignored its timeout. Wait for the outcome, not a second checkout click. Replay `npm run lab -- delayed`.
- **Search ambiguity:** two legitimate title matches generated a Playwright call log containing “waiting for”. Check strict-selector ambiguity before diagnosing timeout. Preserve both search and ambiguous-search controls.
- **Wrong verification:** explicit missing flow selection fell back to page health. Require a structured configuration error before launching a browser. An unexpected page failure is not a correct diagnosis.
- **Strict privacy:** an ambient provider key triggered failure summarization. Keep strict execution model-free; use the local mock-provider checks in cli/test/json-purity.sh.
- **Native confirm:** dismissing deletion leaves the record intact ([#95](https://github.com/verfix-dev/verfix/issues/95)). Do not globally accept dialogs or remove server readback.

## Recording a new lesson

Propose a small diff with context, failed approach, observed consequence, corrected practice, replay command and issue/commit evidence. A different reviewer should reproduce it before marking it verified. Amend superseded entries with evidence. Do not persist customer data, traces, credentials, speculation as fact, or unrelated run logs.
