# Real-app field testing

Run the unmodified TiddlyWiki 5.4.1 server edition on loopback. No hosted app, account, GitHub token or AI key required. Use Node 20.20+ from the repository root:

```sh
npm ci
(cd workers && npx playwright install chromium)
npm run field
npm run field -- create edit
npm run field -- --all
npm run field:queue
```

The default command rebuilds both packages. After building, use `node testbed/real/run.js edit` for a quick replay. Every invocation starts with a new wiki. Each journey gets a fresh CLI process and browser, with distinct record names on the same server. The server stops after the run. Test only disposable data. Each run retains its wiki, traces, generated configs, stderr, report and issue drafts in an ignored directory printed at startup. These can grow large; retain evidence needed for open findings and prune old runs locally.

**Exit 0** means all requested outcomes matched, including intentional negative controls. **Exit 1** means at least one mismatch. **Exit 2** means a harness error. The default CI gate excludes experimental probes; `--all` includes them and currently exits 1. Do not turn this into a green test by accepting an incorrect result.

## Coverage and first findings

| Case | Check |
| --- | --- |
| home | Search and new-note controls visible |
| create | Unicode text in iframe editor; rendered body and server readback |
| edit, tag | Update an existing record; verify body and saved tag through the wiki API |
| search, body-search, no-results | Title and body results, empty search results |
| ambiguous-search | Two legitimate result links: require a multiple-match diagnostic, not a timeout |
| wrong-body | Deliberately wrong expectation must fail with text mismatch, unchanged stored body |
| missing-flow, invalid-json | Reject invalid requests with JSON and exit 2 before launching a browser |
| delete-confirm (probe) | Native confirmation is dismissed; editor remains and the server still has the record |

The readback uses a separate HTTP request to the wiki server. It is not proof of disk durability after restart. Search checks use UI assertions; record readback verifies data, not search relevance. [The remaining coverage plan](./TEAM.md) includes restart, concurrency, accessibility and failure injection.

The first run exposed three different classes of friction. Asking for an absent flow ran unrelated page checks. Malformed JSON emitted no JSON result. The same title appeared twice in search; Playwright's call log said “waiting for” and Verfix suggested increasing the timeout. The fixes now reject missing flows and malformed configs and distinguish selector ambiguity. The positive search case uses scoped text; the ambiguous locator remains a separate negative control. Strict failures also entered AI summarization when a provider was configured. The engine now limits summaries to assisted/exploratory jobs; the CLI purity test uses a local mock provider to check strict mode.

**Efficiency baseline:** in one local gate run the home check took 6.6 s and create took 10.0 s, versus 0.2–0.3 s for config errors. Each row records CLI wall time and stdout bytes, excluding build and server startup. This is not a comparative benchmark. Next, repeat on identical hardware, compare cold and warm browser execution, and test whether reducing startup and trace overhead preserves context isolation. The server's normal OPTIONS and HEAD requests to / returned 404 during this run; inspect these separately from failed user writes before changing console policy.

## Issue queue

Run `npm run field:queue` after experiments. Open `.verfix/field/queue/README.md` for current findings. It groups by wiki version, scenario, expectation and contract fingerprint (ignoring the random port). Generated drafts are local Markdown; no GitHub operations. Keep manual assignments outside regenerated files. Passing reruns move a finding to review, never automatic closure. Inspect evidence before sharing; local reports and logs are not public issue bodies.

Follow the [team handoff](./TEAM.md). For a new defect, add a small scenario and independent control in [scenarios.js](./scenarios.js). Keep an unsupported journey as an explicit probe until the unchanged requirement passes. Use the [checkout lab](../lab/README.md) for controlled fault injection, not as a substitute for this app.
