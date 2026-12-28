# Pilot: verify one real UI change

Do you use a coding agent and still check the same screen by hand after each edit? Try Verfix on **one** of those checks. Keep your existing Playwright tests and CI. The question is whether you would run this check again on your next PR without anyone asking.

[Join the pilot or report a result](https://github.com/verfix-dev/verfix/issues/new?template=pilot.yml). GitHub issues are public. You can participate without sharing your repository, application URL, customer data, credentials, logs or traces. Use a synthetic example if necessary.

## Run a small experiment

1. Pick a recent UI bug you can safely reproduce in local development with synthetic data. Write the expected result **before** testing. For example, “After saving a display name and reloading, the new name is still visible.” Note your usual check and roughly how long it takes.
2. Start your app. In a fresh project checkout without an existing Verfix configuration, run `npx verfix init`, choose strict mode and confirm the local URL. This can install Chromium and write agent instructions. Already configured? Skip init and add a new flow alongside your existing ones. See [installation](./docs/2-getting-started/installation.md).
3. Next.js and Vite projects may have a starter `home-loads` check. A clean page load is not proof that saving works. Use the prompt below or [author a flow](./docs/2-getting-started/configuration.md) yourself.

   > Read the app and Verfix instructions. Add one strict flow with id pilot-check for this requirement: [paste expected result]. Use existing selectors and synthetic data. Assert the user-visible outcome, not just that the action ran. Do not edit the app or other flows. If the requirement cannot be expressed, tell me what is missing.

4. Review the assertions. Run `npx verfix run --flow pilot-check --output json` against the broken app and the fix with **the same flow** and equivalent initial data. Reset data between runs. Check that it fails for the intended reason and passes on the fix. Use `npx verfix show` locally to inspect an unexpected result. A setup error does not count as catching the bug.
5. Keep the check for your next change. Tell us whether you reused it, what you still checked manually, and where you got stuck. A false pass is especially valuable to report.

## How maintainers use feedback

For each report, identify whether the problem was setup, a missing check, the wrong verdict, unclear evidence or slow execution. Prioritize a missed regression over a faster run. Reproduce the smallest safe version in the shared test app, define expected outcomes for both healthy and broken states, then run `npm run lab` from the Verfix checkout. Never copy private customer fixtures into the repository.

After a fix, record the version and reproduction steps on the issue and ask the reporter to retry the **original** check. Track “lab reproduced,” “lab fixed” and “confirmed by user” separately. A green synthetic case alone does not mean the user's problem is solved.
