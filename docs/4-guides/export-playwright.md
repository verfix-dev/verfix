# Export one strict flow to Playwright Test

The experimental exporter writes a standalone TypeScript spec to stdout. Use a
new filename. Shell redirection truncates an existing file even on errors.

```sh
verfix export-playwright verfix.config.json > checkout.spec.ts
```

Review the generated URLs and selectors before running the spec. It embeds
literal config values, so keep secrets out of the input. With the Playwright
package and its Chromium browser installed, run the exported test directly.

```sh
npx playwright test checkout.spec.ts
```

The spec imports `playwright/test` and needs no Verfix installation or keys.

## Supported input

| Config | Supported fields |
| --- | --- |
| Root | HTTP(S) `baseUrl`, explicit `"mode": "strict"`, exactly one entry in `flows` |
| Flow | `name`, optional `id`, nonempty `steps` and `assertions` |
| Steps | `navigate` with `url`, `click` with `selector`. Both accept a positive integer `timeout` in ms |
| Assertions | `text_visible` with `value` and optional `selector`, `selector_visible` with `selector`, `url_contains` or `title_contains` with `value` |

Unsupported fields, steps, assertions and interpolation stop export with exit
code 2 and no spec. The diagnostic includes the zero-based JSON path. For
example, a flow using saved authentication or an optional action needs a
manual port.

The test mirrors the initial navigation, DOM settling, first-match clicks
and snapshot checks. Playwright stops at the first failed assertion. Verfix
artifacts, failure hints and aggregate reporting stay in the original run.
Browser settings, instrumentation overhead and timeouts in the receiving
project can affect results. Verify parity on both working and broken fixtures.

## Repository parity check

From the repository root after `npm ci` and `npx playwright install chromium`:

```sh
npm run build -w workers
npm run build -w cli
node --test cli/test/playwright-export.test.js
```
