# Checkout lab

One local app, one strict flow, one independent rule: SAVE20 must create **exactly one $80 order**. The browser checks the receipt, HTTP success and order history. The runner checks the server's private ledger, not the text the browser saw. No external payment service, account or model.

From the repository root with Node 20.20+:

```sh
npm ci
(cd workers && npx playwright install chromium)
npm run lab
```

The command rebuilds both packages. For a fast rerun on the current build use `node testbed/lab/run.js delayed`. Supply several names or repeat a name to compare repeated runs. Each gets an ephemeral loopback port, empty ledger and fresh CLI process. The existing general testbed smoke check and agent repair benchmark are separate.

| Variant | Expected ledger | Required result |
| --- | --- | --- |
| healthy | [80] | pass |
| delayed | [80] | pass despite 1.5 s receipt delay |
| noop | [] | fail: no order request |
| rejected | [] | fail: HTTP 503 |
| wrong-total | [100] | fail: receipt mismatch |
| duplicate | [80, 80] | fail: history count mismatch |

**Reproduce a false pass:** run `npm run lab -- --receipt-only`. This intentionally removes the history assertion in a generated copy, runs duplicate and exits 1: the receipt and HTTP response look correct. Run `npm run lab -- duplicate` to see the full contract catch the same bug. No engine can infer a hidden duplicate from the receipt alone.

Exit 0 means agreement, including expected failures. Exit 1 means a wrong verdict, diagnosis or fixture. Exit 2 means a runner/CLI error. Inspect `.verfix/lab/gate/latest.json` (or `receipt-only/latest.json` under the same parent) for expected results, observed orders, wall time, errors and trace paths. Reports are replaced each run; preserve a copy before comparisons. Treat traces as local data.

## One iteration per gap

1. **Reproducer:** translate a pilot report into the smallest synthetic variant in [checkout.js](./checkout.js). Define the expected ledger and diagnosis in [run.js](./run.js) first. Verify the fault actually occurs. Run healthy and the new case together.
2. **Implementer:** use the JSON to distinguish a fixture problem, missing contract, bad timing or an engine defect. Fix the smallest responsible layer. Never change the ledger expectation to fit the verdict. Add a focused package test for engine changes.
3. **Reviewer:** rerun the unchanged failing example and all controls, inspect the failure type and ensure no click was repeated. Record before/after, time, remaining uncertainty and next experiment. Ask the reporter to retry their original workflow.

One person can do all three. With multiple agents, keep the reviewer independent and freeze expectations before assigning the fix. Run one lab command at a time per checkout. CI runs all six cases on PRs. A real user confirming a fix is a separate milestone.
