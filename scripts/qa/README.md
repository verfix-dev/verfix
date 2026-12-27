# Daily QA explorer

[Workflow](../../.github/workflows/daily-qa.yml) runs on GitHub-hosted Linux at 02:30 UTC (08:00 IST) once on main. The Actions tab also offers **Run workflow**. PRs touching the workflow or QA scripts preview the deterministic checks only. No laptop, provider key or publishing permission is needed for these checks.

Each run builds Verfix and checks the checkout ledger, all real-app cases including probes, and a rotating TiddlyWiki body search (accented, Japanese, punctuation, numeric). Reproduce an extra case with e.g. `VERFIX_SEARCH_PROBE=accent npm run field -- search-accent`. The rotation is a curated set, not automatic invention of new journeys. See the [team workflow](../../testbed/real/TEAM.md) to add coverage.

## Read the morning report

Open **Actions → Daily QA explorer → run summary**. Download the daily-qa artifact for a Markdown report and metrics (30 days). Raw traces, wiki contents and CLI output are not included in the report. CI logs and artifacts in a public repository are not private: use synthetic data only.

- A match includes detecting an intentionally wrong outcome. An incomplete suite or infrastructure error fails the workflow.
- The known deletion mismatch is reported separately only for its specific failed editor count and server mismatch while #95 is open. Changed failures or recurrence after closure fail the job.
- The agent compares the same contract and outcome to its last observation, not necessarily yesterday. Only main writes the history cache. Cache eviction resets counts; the reviewed lessons in [AGENT.md](./AGENT.md) survive. Timing deltas are observations, not performance gates.
- Up to three new findings get draft text, never automatic publication. Keep the generated [vf:…] marker in issue titles for exact deduplication against the latest 1,000 issues, open and closed. Manually search for unmarked duplicates before posting. Replays remain red until resolved. Review proposed lessons via PR; do not turn unreviewed model output into instructions.

## Optional Codex investigator

This uses the API-backed Codex GitHub Action, not a personal ChatGPT session. To opt in, configure a repository Actions secret named OPENAI_API_KEY and set the repository Actions variable VERFIX_CODEX_QA to true. API usage is billable. Disable by unsetting the variable. Never put credentials in an issue or commit.

On main only, in a separate job with read-only repository access, Codex reviews the measurements, curated lessons and scenario definitions. Its brief is uploaded as codex-qa-brief. It does not approve fixes, post issues, push or merge. Without the opt-in the browser suite, comparisons and drafts still run.

Run `node --test scripts/qa/report.test.js` to test triage without Chromium. The report builder expects a clean runner with exactly one field run.
