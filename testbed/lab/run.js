const { execFile } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const checkout = require('./checkout');

const cases = {
  healthy: { ledger: [80] },
  delayed: { ledger: [80] },
  noop: { ledger: [], failure: 'network_failure' },
  rejected: { ledger: [], failure: 'network_failure' },
  'wrong-total': { ledger: [100], failure: 'text_mismatch' },
  duplicate: { ledger: [80, 80], failure: 'assertion_failed' },
};
const cli = path.resolve(__dirname, '../../cli/dist/index.js');
const config = require('./verfix.config.json');

function verify(url, cwd) {
  const args = [cli, 'run', '--config', 'verfix.config.json', '--url', url, '--output', 'json', '--quiet'];
  return new Promise((resolve, reject) => {
    execFile(process.execPath, args, {
      cwd, timeout: 60000, env: { ...process.env, VERFIX_TELEMETRY: 'off', CI: 'true' },
    }, (error, stdout, stderr) => {
      try {
        const result = JSON.parse(stdout);
        const code = error ? error.code : 0;
        if (code !== (result.passed ? 0 : 1) || typeof result.passed !== 'boolean'
            || !Array.isArray(result.failures)) throw new Error('Invalid CLI result');
        resolve(result);
      } catch (e) {
        reject(new Error([e.message, error?.message, stderr, stdout].join('\n')));
      }
    });
  });
}

async function run(name, cwd) {
  const { server, orders } = checkout(name);
  const start = Date.now();
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const result = await verify('http://127.0.0.1:' + server.address().port, cwd);
    const expected = cases[name];
    const shouldPass = orders.length === 1 && orders[0] === 80;
    const types = result.failures.map(f => f.type);
    let outcome = 'match';
    if (JSON.stringify(orders) !== JSON.stringify(expected.ledger)) outcome = 'fixture-error';
    else if (result.passed !== shouldPass) outcome = result.passed ? 'false-pass' : 'false-failure';
    else if (expected.failure && !types.includes(expected.failure)) outcome = 'wrong-diagnosis';
    return { name, outcome, orders, shouldPass, types, ms: Date.now() - start, result };
  } finally {
    server.close();
  }
}

async function main() {
  const names = process.argv.slice(2);
  const demo = names[0] === '--receipt-only';
  if (demo) {
    names.shift();
    config.flows[0].assertions = config.flows[0].assertions.filter(a => a.type !== 'selector_count');
    if (!names.length) names.push('duplicate');
  }
  if (!names.length) names.push(...Object.keys(cases));
  for (const name of names) {
    if (!Object.hasOwn(cases, name)) throw new Error('Unknown case: ' + name);
  }
  const cwd = path.resolve('.verfix/lab', demo ? 'receipt-only' : 'gate');
  fs.mkdirSync(cwd, { recursive: true });
  fs.writeFileSync(path.join(cwd, 'verfix.config.json'), JSON.stringify(config));
  const rows = [];
  for (const name of names) {
    const row = await run(name, cwd);
    rows.push(row);
    console.log(name, row.outcome, row.ms + 'ms', row.types.join(', '));
    if (row.outcome !== 'match') process.exitCode = 1;
    fs.writeFileSync(path.join(cwd, 'latest.json'), JSON.stringify(rows, null, 2));
  }
  console.log('Report:', path.join(cwd, 'latest.json'));
}

main().catch(error => { console.error(error); process.exitCode = 2; });
