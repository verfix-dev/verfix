# Hybrid mode was removed

For a browser on your machine, use [local verification](../2-getting-started/getting-started.md)
with `verfix run`. The CLI runs Playwright directly, so you can reach localhost
without starting Docker or a separate worker.

For a containerized browser, use the [Docker server](docker-runtime.md) with
`verfix run --server`. The image includes workers. See [Docker networking](docker-networking.md)
for access to services on your host.

The [archived guide](https://github.com/verfix-dev/verfix/blob/e261bcffdd421ba641f468fac2e2356f050d7ea6/docs/4-guides/hybrid-mode.md)
describes the retired setup.
