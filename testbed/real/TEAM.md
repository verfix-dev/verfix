# Real-app QA team

Start at the repository root with `npm run field`. Inspect the report and issue drafts under `.verfix/field/`. This command runs the checks; the roles below are assignments for a coordinator, not background jobs. The runner and queue only produce local drafts. For an explicit QA Explorer task, follow its [publication rules](../../.agents/skills/qa-explorer/SKILL.md); `--dry-run` is local only. Other roles still need explicit publication authorization. Keep traces, wiki data and identifying information out of drafts and commits.

## One iteration

1. **Coordinator** picks one user outcome and one suspected failure mode. Record the app version, Verfix revision, browser, seed data, expected result and an independent way to check it. Preserve before/after reports separately; generated files can be replaced on rerun. Run only one writer per checkout. Give simultaneous browser runs separate workspaces, ports and disposable wikis.
2. **Explorer and usability reviewer** work in parallel. The explorer reproduces a mismatch on a clean wiki and adds a healthy control. The reviewer starts from the documented command, not the explorer's workaround. Neither patches the engine. Record unsupported actions as coverage gaps, not app failures.
3. **Coordinator** deduplicates findings and chooses one ready item per fixer. Separate defects in the app, Verfix engine, flow expectation, harness/environment and onboarding. If an independent check cannot establish the expected result, mark it unverified. A setup failure is not a caught bug.
4. **Fixer** owns only the assigned code and its focused tests. Preserve the app, data, assertions and expected verdict. If a contract itself is wrong, return it for separate review rather than changing the test to pass.
5. **Independent verifier** replays the frozen example on a fresh wiki, checks the independent evidence, runs the healthy and negative controls, then runs the relevant package tests and `npm run field`. For shared engine changes also run [the checkout lab](../lab/README.md). Record any skipped checks. Reject a change that removes evidence, retries a write, skips a flow or merely increases sleeps. A new failing case goes back to triage.

### Handoff prompts

Replace bracketed values. Agents return evidence, not just a verdict.

- **Explorer:** “On [app/version] reproduce [journey] with [seed]. Compare Verfix to [independent check]. Return the smallest replay, control, observed facts and missing evidence. No product edits.”
- **Usability:** “Follow [quickstart] without coaching. Log each command, unclear decision, manual workaround, first useful verdict time and repeated-run cost. Suggest one measurable improvement.”
- **Fixer:** “Take [draft ID]. Reproduce before editing [owned files]. Fix only the responsible layer. Add a regression test. Return the diff summary, test commands, results and remaining risks. Do not close the draft.”
- **Verifier:** “Review [draft ID] without accepting the fixer's conclusion. Use the original inputs on a new wiki. Report before/after verdicts and evidence, controls, runtime and either verified or reopen with a reason.”

## Coverage queue

This is a test plan, **not** a claim of implemented coverage. Mark each row by scenario as tested, blocked, unsupported or untested. For a new app, replace the wiki examples with its core records, state transitions and independent read path.

| Risk | TiddlyWiki exercise | Independent check or measure |
| --- | --- | --- |
| Lost or duplicate writes | Create, edit, save twice, reload, restart | Read stored title, body and record count outside the current page |
| Destructive changes | Cancel edit, cancel delete, confirm delete | Compare saved record and unrelated neighbor before/after |
| Wrong target | Similar titles, Unicode, punctuation, repeated text | Check exact stored title and content, not a global text match |
| Search and navigation | Tag, filter, empty result, back, reopen by link | Compare result titles to seeded records and selected document |
| Recovery | Delayed or rejected save, retry, stale second tab | Compare displayed save state to persisted data and number of writes |
| Isolation | Reverse flow order, fresh session, two independent wikis | Compare solo and combined results; no earlier evidence may count |
| Accessibility and layout | Keyboard-only edit, narrow viewport, hidden controls | Check focus order, usable names and whether controls can be reached |
| Developer experience | First install, missing dependency, typo, bad selector | Count interventions, reruns, misleading suggestions and time to recover |
| Efficiency and flakiness | Repeat identical journeys on a clean seed | Separate setup/build from browser time; record verdict flips, report bytes and artifact size |

For performance comparisons use the same machine, versions, data and outcome checks. Record cold setup separately, then at least five comparable runs per revision. Report raw timings and median with sample size, not a broad speed claim. Count false passes per known-bad run and false failures per known-good run; list infrastructure errors separately.

## Local backlog

Keep a separate local triage log beside the generated drafts so reruns do not erase ownership. Deduplicate by app + journey + violated expectation + failure class, not timestamps or trace IDs. Merge recurrence evidence into the same item. For manual findings use this GitHub-ready body:

```text
Title: [area] action → unexpected outcome
ID / severity / owner / verifier / status:
App + Verfix + browser versions / seed:
Minimal commands and steps:
Expected result / independent evidence:
Actual result / Verfix verdict / repetitions:
User impact / time or workarounds:
Healthy control / acceptance test:
Before → after / remaining gaps:
```

Prioritize silent false passes or lost data, then false failures and blocked journeys, then recurring friction and runtime. Move items through **observed → reproduced → assigned → ready for review → verified**. Only the verifier marks verified. For external reports distinguish local verification from [pilot user confirmation](../../GROWTH.md).
