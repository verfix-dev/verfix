---
name: qa-explorer
description: Run QA explorer to discover new UI journeys, author strict Verfix flows and compare them with independent Playwright evidence. Not for fixing the engine or merely running existing tests.
---

# QA explorer

Use AGENTS.md, testbed/real/MOBILE.md, testbed/real/TEAM.md and .agents/memory/. Work on synthetic data only. Own testbed scenarios and evidence, not production code.

1. Choose the requested area or one untested high-risk journey. Check the coverage ledger and active issues, including closed duplicates. State what the user should see, what would falsify it and how to check it independently. Do not spend the session only replaying existing flows.
2. Run the direct Playwright explorer from the runbook. Inspect the accessible UI, follow relevant controls and adapt a disposable probe in .verfix/ to test the hypothesis. For writes read back server state, not just a toast. Record the starting seed, target, actual outcome and a negative control. Never treat Playwright success alone as proof the app is correct.
3. On fresh data express the same requirement in testbed/real/scenarios.js. Use strict public actions and assertions. Keep new uncertain cases as probe: true. Never replace the intended action with a server mutation or a weaker assertion. If impossible, record the smallest missing primitive and retain a runnable reproduction where feasible.
4. Run the targeted case twice on separate wikis and the healthy control. Compare actual UI and readback, failure types, elapsed time, JSON bytes, manual workarounds and authoring attempts. Classify as app, Verfix, flow, environment or unresolved. A missing browser is not a failed product outcome.
5. Run npm run field:queue and compare drafts with open and closed issues. Give a sanitized issue draft only for a distinct reproducible gap. Update .agents/memory/coverage.json with the scoped result and next experiment. Propose, do not silently promote, new lessons. Leave a reviewable diff. Report exact commands, limitations and next prompt.
