# Summarize a Playwright Test run offline

The experimental importer reads an existing Playwright JSON reporter file. It preserves test identity, source location, project, expected status, outcome and retry history. Use it to compare failing and flaky runs without rewriting tests.

From a trusted Playwright project, save a report with the existing suite.

```sh
npx playwright test --reporter=json > playwright-report.json
```

Run the importer separately, including after a failed test command.

```sh
verfix import-playwright playwright-report.json > summary.json
```

A successful import exits 0 even when tests failed. Keep the original Playwright exit code as your CI gate. Check `stats.unexpected`, `stats.flaky` and `globalErrorCount` before investigating individual entries in `tests[].results`. The summary cannot reconstruct runner exit policies such as fail-on-flaky.

The importer accepts regular files up to 32 MiB with the Playwright 1.x JSON structure (tested with 1.61.1). Invalid, unsupported or inconsistent input produces a JSON error and exit code 2. HTML and blob reports require conversion by Playwright first.

Only the report is parsed. No project code runs and no model or network access is needed. Attachment paths are untrusted references (`unverified_path`). The importer never opens them or checks whether files exist. Inline bodies are marked `inline_omitted`, and entries with neither path nor body are marked `missing`. Raw errors and console output are omitted. Test titles, paths and names may still contain sensitive data. Review before sharing.
