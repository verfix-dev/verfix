const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { getFreePort, waitForPort, startApp } = require('../run');

const fixture = path.resolve(__dirname, '../cases/broken-api');
const playwright = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');
const verfix = path.resolve(__dirname, '../../cli/dist/index.js');

// An unrelated failure (including browser startup) never counts as detection.
function verdict(tool, code, report) {
  if (tool === 'verfix') {
    if (code === 0 && report.passed === true && report.failures?.length === 0) return 'pass';
    const failure = report.failures?.[0];
    if (code === 1 && report.passed === false && report.failures?.length === 1 &&
        failure.type === 'network_failure' && failure.detail?.includes('/api/order → 500')) return 'detected';
  } else {
    const results = report.suites?.[0]?.specs?.[0]?.tests?.[0]?.results;
    if (results?.length !== 1 || report.errors?.length) return 'error';
    const result = results[0];
    if (code === 0 && result.status === 'passed') return 'pass';
    if (code === 1 && result.status === 'failed' && result.error?.message?.includes('order HTTP 500')) return 'detected';
  }
  return 'error';
}

function trial(tool, url) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'order-bench-'));
  try {
    fs.copyFileSync(path.join(fixture, 'verfix.config.json'), path.join(dir, 'verfix.config.json'));
    const env = { ...process.env, ORDER_URL: url, VERFIX_TELEMETRY: 'off' };
    delete env.VERFIX_RUNNER;
    delete env.VERFIX_AI_KEY;
    for (const key of Object.keys(env)) {
      if (key.endsWith('_API_KEY') || key.startsWith('PLAYWRIGHT_JSON_OUTPUT')) delete env[key];
    }
    const args = tool === 'verfix'
      ? [verfix, 'run', '--base-url', url, '--output', 'json']
      : [playwright, 'test', 'order.spec.js', '--workers=1', '--reporter=json', '--output', dir];
    const start = performance.now();
    const child = spawnSync(process.execPath, args, {
      cwd: tool === 'verfix' ? dir : __dirname, env, encoding: 'utf8', timeout: 90000,
    });
    const wall_ms = Math.round(performance.now() - start);
    let observed = 'error';
    try {
      observed = verdict(tool, child.status, JSON.parse(child.stdout));
    } catch {
      // Record malformed output and subprocess failures as unsuccessful trials.
    }
    if (observed === 'error') console.error(tool, child.error || child.stderr || 'Unexpected report');
    return { tool, wall_ms, observed, exit: child.status, timed_out: child.error?.code === 'ETIMEDOUT' };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function summary(rows) {
  const groups = {};
  for (const row of rows) (groups[row.tool + '/' + row.variant] ??= []).push(row);
  return Object.entries(groups).map(([group, trials]) => {
    const times = trials.map(row => row.wall_ms).sort((a, b) => a - b);
    const n = times.length;
    return {
      group, n,
      misses: trials.filter(row => row.observed !== row.expected).length,
      min_ms: times[0],
      median_ms: (times[Math.floor(n / 2)] + times[Math.floor((n - 1) / 2)]) / 2,
      max_ms: times[n - 1],
    };
  });
}

async function main(repeats) {
  if (!Number.isSafeInteger(repeats) || repeats < 1) throw Error('Expected a positive integer repeat count');
  const rows = [];
  for (const variant of ['fixed', 'broken']) {
    const expected = variant === 'fixed' ? 'pass' : 'detected';
    const port = await getFreePort();
    const server = startApp(path.join(fixture, variant === 'fixed' ? 'fixed' : '', 'app/server.js'), port);
    try {
      await waitForPort(port, 5000);
      const tools = ['playwright', 'verfix'];
      for (let round = 1; round <= repeats; round++) {
        for (const tool of tools) {
          rows.push({ variant, round, expected, ...trial(tool, 'http://127.0.0.1:' + port) });
        }
        tools.reverse();
      }
    } finally {
      server.kill();
    }
  }
  console.log(JSON.stringify({
    fixture: 'broken-api', node: process.version, playwright: require('playwright/package.json').version,
    verfix: require('../../cli/package.json').version, summary: summary(rows), rows,
  }, null, 2));
  if (rows.some(row => row.observed !== row.expected)) process.exitCode = 1;
}

module.exports = { verdict, summary };
if (require.main === module) main(Number(process.argv[2] ?? 2)).catch(error => {
  console.error(error);
  process.exitCode = 2;
});
