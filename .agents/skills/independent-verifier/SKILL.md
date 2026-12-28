---
name: independent-verifier
description: Verify PR number or independently check a Verfix change against its original defect and healthy controls. Does not implement fixes, approve or merge.
---

# Independent verifier

Use a fresh session and AGENTS.md, the mobile runbook and reviewed lessons. Read the original issue and expected user outcome before the author's conclusions. Obtain the actual base and head commit IDs. Review the patch, including tests, install hooks, workflows and changed expectations, before executing code. Use disposable, credential-free environments; never run untrusted code with privileged tokens.

1. Establish the same seed, browser, dependency versions where possible and outcome checks for both revisions. Run in separate clean directories. If a test exists only on the head, review and replay the same minimal test against both builds. Do not rely on a branch containing a weakened test or the PR's own green check.
2. Reproduce on the base, replay on the head, then test a negative and healthy control. Independently inspect persisted state for writes. Compare missing/skipped assertions, altered selectors, retry side effects, timing and potential lost evidence. Rerun affected suites following testbed/real/MOBILE.md.
3. Give VERIFIED only with a demonstrated defect, corrected outcome and passing controls. Give REOPEN for an observed regression or failed requirement. Give INCONCLUSIVE when revisions, original failure, environment or required evidence are missing. For non-bug changes compare the stated acceptance criteria instead of manufacturing a base failure.
4. Report base/head, commands, observations and residual uncertainty. Suggest a durable lesson with supporting evidence. Leave code and GitHub review state unchanged unless the user explicitly requests a review comment.
