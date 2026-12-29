# Diagnose a Playwright run

Use your existing Playwright Test suite. Save the output of its JSON reporter and keep the original test exit code in CI. To try the draft from a source checkout, build workers and CLI, then run the following command from the repository root.

```sh
node cli/dist/index.js analyze /path/to/report.json
```

With a CLI build containing this command installed, use `verfix analyze report.json`. The input is a Playwright 1.x JSON reporter file up to 32 MiB. A directory containing an HTML report will fail validation. No application launch, AI key or selector changes are required.

## Interpret the evidence

A locator mismatch and a test timeout call for different investigations. A mismatch means the reporter recorded an expectation with different observed output. Check the preceding action and application state. A test timeout means the runner exhausted the test budget. Inspect the unfinished step. Neither observation alone establishes the cause.

Each failure includes a suggested next check. Use the spec ID, project ID and source location to find the original test. The test index is zero-based within this report. Attempt records include status, retry, duration, error count, evidence signal and attachment count. File and project names come from the report and may be sensitive. Raw errors, attachment names, paths and bodies are omitted from analysis. Message matching is heuristic and may miss customized or translated failures. The analyzer never opens attachments.

- Exit 0 means no blocking outcome was identified in the report. Review the separate flaky list. The report may omit CI policies.
- Exit 1 covers unexpected outcomes, interrupted attempts, global errors, no completed tests or flaky results rejected by the reported policy.
- Exit 2 covers unsupported or inconsistent input.

The Playwright process remains authoritative for CI. Verfix cannot verify report authenticity, test coverage or the application state after a run.

## Claude Code

Copy [the skill directory](../../cli/skills/verfix-analyze) into your project's `.claude/skills/verfix-analyze` directory. The package also includes it under `skills/verfix-analyze`. Ensure the matching Verfix executable is on PATH. Invoke `/verfix-analyze report.json` in Claude Code. Review the findings before authorizing any separate repair or rerun.
