# Parallel verification changes

Use one coordinator and independent worktrees when several contributors or agents work on the same release. Follow [CONTRIBUTING.md](../../CONTRIBUTING.md) for package checks and review requirements.

## Before editing

1. Record the base commit, issue, owner, affected contracts, dependency order and a failing example for each change. Check open PRs for overlapping work.
2. Give each issue a branch and a separate worktree. Run `npm ci` in each worktree so workspace dependencies resolve to that checkout. Keep browser state, fixture data, ports and run artifacts separate.
3. Assign one owner to each shared contract. Agree on schema, error behavior and compatibility before starting dependent changes. Keep optional experiments out of the default execution path.

## First integration exercise

For [the verification pilot](https://github.com/verfix-dev/verfix/issues/122), review these changes separately.

| Work | Owner's evidence | Independent check |
| --- | --- | --- |
| Inline assertions (#98) | Step index and original failure | A failed check prevents the next click |
| Control state (#99) | Real Chromium transitions | A missing control fails both state checks |
| Playwright import (#116) | Saved JSON from an unchanged suite | Preserve retries, skipped tests and the original verdict without executing the suite |
| Paired benchmark (#117) | Reproducible fixture and expected outcomes | Seed a defect and verify each arm detects it |

Combine #98 and #99 on a temporary integration branch. Check a disabled button, complete the form, verify it is enabled and click. Repeat with a broken form and verify that the click never occurs. Run the same fixture through the benchmark where supported. Report missing coverage explicitly.

## Review and handoff

- The author records the base SHA, changed files, test commands, outcomes, known limitations and sanitized evidence in the PR. Keep secrets and private application data out of examples.
- A reviewer other than the author repeats the failure case, checks compatibility across the CLI, worker, SDK and API where affected, and verifies strict runs need no model. Preserve the original assertions and failure taxonomy.
- The coordinator tests the combined changes from a clean build, records any ordering constraints and routes failures back to the relevant branch. Distinguish observed facts from suspected causes.
- Keep incomplete changes in draft. A maintainer reviews before merge. Release and publishing are separate decisions.
