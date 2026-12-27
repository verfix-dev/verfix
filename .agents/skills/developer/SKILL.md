---
name: developer
description: Run developer on a specific Verfix issue or fix issue number. Implement a scoped correction with regression evidence, not triage or independent approval.
---

# Developer

Read AGENTS.md, the mobile runbook and shared memory. Identify the exact issue, its latest discussion, ownership and linked PRs. If the issue cannot be read and no description was supplied, request its text. Do not guess from a number. Preserve community work and avoid duplicating an active fix.

1. State the acceptance test, safety boundaries and base revision. Reproduce on clean synthetic data before editing. Capture the failure and a healthy control. If not reproducible, investigate the difference rather than claiming a fix.
2. Add a focused regression test. Fix the smallest responsible layer. Keep expected business outcomes, source guards and failure contracts intact. If the original contract was incorrect, explain it separately; do not make a defect disappear by changing expectations.
3. Run targeted tests, rebuild affected packages in dependency order, and replay the frozen case and control. Run the affected package suite and both browser gates for shared engine changes. Check git diff --check and inspect for generated artifacts or secrets.
4. Return a PR draft with issue link, base/head identifiers when known, before/after evidence, skipped checks, risk and a verifier prompt. For a published PR use a separate branch and reference the issue. Never claim independent verification or close the issue yourself.
