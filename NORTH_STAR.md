# Verfix North Star

*Derived 2026-07-08 from a full repo + market review. Companion to [ROADMAP.md](./ROADMAP.md)
(the how); this is the what and the why-us. Re-review quarterly; delete sections that stop being true.*

---

## The goal, in one sentence

> **Verfix is the verification gate every AI-generated change passes on its way to users:**
> agents author a flow once, then it is replayed deterministically — in the agent's
> edit→verify loop, at the PR gate, and against the deployed app — without model inference in strict replay, with
> typed failures that close the agent's fix loop and results humans can trust without
> opening a browser themselves.

"Best in its field" therefore does **not** mean best browser automation, best test framework,
or best AI agent. Those fields have entrenched winners (Playwright, Stagehand, browser-use).
Verfix's field is one layer up: **the trust layer between an AI
coding agent's claim of "done" and the users the change ships to.** The pain it removes is
specific: today, when an agent's PR is raised, merged, or deployed, a human still has to
click through the app to know it worked. Win that layer.

## What counts as progress

1. **Trust:** how often does a known broken outcome pass? Report misses per broken run, false failures per healthy run, inconsistent verdicts on unchanged input, and execution errors separately. Use the [checkout lab](./testbed/lab/README.md) as a regression gate, not a proxy for all applications.
2. **Adoption:** how many external teams reuse the same check independently on a second change within seven days of activation? Activation means catching a real bug and passing its fix without weakening the check. See the [pilot](./GROWTH.md).
3. **Efficiency:** measure time to first useful result, repeat latency, token cost and [agent repair rate](./benchmark/README.md). A faster wrong verdict is not progress.

## Product boundaries

Strict replay needs no model. Agents can propose checks; teams own the expected behavior. The source guard reports changes, not intent. Browser evidence establishes only the outcomes actually checked. Preserve the local workflow and versioned JSON contract. See the [roadmap](./ROADMAP.md) for experiments and exit criteria.
