# Run the Verfix team from a phone

Choose Codex Cloud with the connected verfix-dev/verfix repository. Select a revision containing [the role router](../../AGENTS.md) (before merge use feat/real-app-verification). Start a separate task per role. These are instructions for the current Codex session, not four running services. No scheduler, model API key or extra GitHub bot is required.

| Send this message | Expected result |
| --- | --- |
| Run manager | Priorities, one eligible issue and a new QA journey |
| Run QA explorer | A Playwright reference, Verfix flow or concrete limitation, evidence and coverage diff |
| Run developer on issue #95 | Reproduction, scoped change, tests and PR draft if still actionable |
| Verify PR #94 | Independent base/head comparison and verdict, not a GitHub approval |

If the picker does not list a role, ask Codex to read AGENTS.md and run the named role. If GitHub access is missing, paste the original issue and supply the revisions to compare. A new session cannot see a previous session's uncommitted work: use a shared branch, PR or merged change. To publish, explicitly ask for a PR or issue. Keep merge decisions with the maintainer.

## Cloud environment setup

In a clean Node 22 Linux checkout, use the following as the environment setup script with package and browser downloads enabled:

```sh
npm run agents:setup
npm run explore -- home
```

The first command performs a clean install, builds workers before CLI and installs the worker's Chromium. If the Linux image lacks libraries, install them during image setup with `(cd workers && npx playwright install --with-deps chromium)` where system package installation is allowed. Keep the same browser cache path for setup and task execution. Do not reinstall for every exploration in an already provisioned task. The manager does not need Chromium. No live accounts, customer data, Docker or provider secrets are needed.

## Explore before writing a check

1. Run `npm run explore -- edit` for the accessibility tree and server seed. Choose an existing seed from [scenarios.js](./scenarios.js) or add a small new synthetic one. Each invocation starts an independent wiki on a random loopback port.
2. Run `npm run explore -- edit testbed/real/reference-edit.js` for an [independent reference](./reference-edit.js). Adapt a copy under `.verfix/probe.cjs` to the new user journey. Run `npm run explore -- edit .verfix/probe.cjs`. The callback receives page, browser, url, title and read(noteTitle). Use browser.newContext() for a second user and read() for server state. Probes are executable Node code: inspect them first, never run untrusted snippets. Only synthetic wiki data belongs here.
3. Express the journey separately in Verfix. After building, run `node testbed/real/run.js edit` or substitute the new case name. For the optional input matrix use e.g. `VERFIX_SEARCH_PROBE=unicode npm run field -- search-unicode`.
4. Compare evidence per [TEAM.md](./TEAM.md). Run `npm run field:queue` to deduplicate local findings, then search related GitHub issues when available. Never assume local queue data persists between sessions.

## Verification and handoff

Build after production changes. Use `npm test -w workers` or `npm test -w cli` for the affected package, `bash cli/test/json-purity.sh` for CLI output (needs jq), and `npm run field` plus `npm run lab` for browser gates. Optional probes are separate; `npm run field -- --all` currently includes the known deletion gap. Include explicit skipped tests in the report.

For a new finding add a short item to [coverage.json](../../.agents/memory/coverage.json) under investigations: journey, revision, exact replay, independent evidence, verdict, issue link if any, and next experiment. Update the matching backlog entry; do not mark unsupported behavior verified. Keep raw run data ignored. Propose validated takeaways in [lessons.md](../../.agents/memory/lessons.md). Share the diff via the requested PR or branch so later tasks can retrieve it.
