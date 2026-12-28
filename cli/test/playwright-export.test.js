// Run after building the CLI and worker, with Playwright Chromium installed.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const http = require('node:http');
const { exportPlaywright } = require('../dist/playwright-export');
const cli = require.resolve('../dist/index');
const fixture = path.resolve(__dirname, '../../benchmark/cases/drifted-selector');
const config = require(path.join(fixture, 'fixed/verfix.config.json'));

test('reject unsupported input and identify its location', () => {
  const change = (fn, pattern) => {
    const copy = structuredClone(config);
    fn(copy, copy.flows[0]);
    assert.throws(() => exportPlaywright(copy), pattern);
  };
  change(c => c.mode = 'assisted', /mode/);
  change(c => c.flows.push(c.flows[0]), /flows/);
  change((c, f) => f.steps[1].optional = true, /flows.0.steps.1.*optional/);
  change((c, f) => f.assertions.push({ type: 'no_console_errors' }), /flows.0.assertions.1.type/);
  change((c, f) => f.assertions[0].value = '${TOKEN}', /flows.0.assertions.0.value/);
  change((c, f) => f.steps[0].url = 'file:///tmp', /flows.0.steps.0.url/);
});

test('exported spec and original strict flow agree on a pass and a text mismatch', async t => {
  const server = http.createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end(`<title>Checkout</title><button data-testid="submit-order"
      onclick="document.querySelector('#status').textContent='Order submitted'">Submit</button>
      <p id="status"></p>`);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const { port } = server.address();
  const dir = fs.mkdtempSync(path.join(__dirname, 'export-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const run = (...args) => new Promise(resolve => execFile(process.execPath, args, {
    cwd: dir, timeout: 90000, encoding: 'utf8',
    env: { ...process.env, VERFIX_TELEMETRY: 'off', VERFIX_RUNNER: 'local' },
  }, (err, stdout, stderr) => resolve({ status: err ? err.code : 0, stdout, stderr })));
  const playwright = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');
  const input = structuredClone(config);
  input.baseUrl = 'http://127.0.0.1:' + port;
  const flow = input.flows[0];
  flow.name = 'Quotes " and \nnewlines must remain data';
  flow.assertions.push(
    { type: 'title_contains', value: 'CHECKOUT' },
    { type: 'selector_visible', selector: '#status' },
    { type: 'url_contains', value: '127.0.0.1' },
  );
  const filename = 'verfix.config.json';
  for (const expected of [0, 1]) {
    if (expected === 1) flow.assertions[0].value = 'Missing confirmation';
    fs.writeFileSync(path.join(dir, filename), JSON.stringify(input));
    const source = await run(cli, 'export-playwright', filename);
    assert.equal(source.status, 0, source.stderr);
    fs.writeFileSync(path.join(dir, 'order.spec.ts'), source.stdout);
    const original = await run(cli, 'run', '--output', 'json');
    const exported = await run(playwright, 'test', 'order.spec.ts', '--reporter=json', '--output', path.join(dir, 'results'));
    assert.equal(original.status, expected, original.stderr);
    assert.equal(exported.status, expected, exported.stderr || exported.stdout.slice(-1500));
    const report = JSON.parse(exported.stdout);
    assert.equal(report.stats[expected ? 'unexpected' : 'expected'], 1);
    if (expected) {
      assert.equal(JSON.parse(original.stdout).failures[0].type, 'text_mismatch');
      assert.match(report.suites[0].specs[0].tests[0].results[0].error.message, /Missing confirmation/);
    }
  }

  flow.steps[0].optional = true;
  fs.writeFileSync(path.join(dir, filename), JSON.stringify(input));
  const failed = await run(cli, 'export-playwright', filename);
  assert.equal(failed.status, 2);
  assert.equal(failed.stdout, '');
});
