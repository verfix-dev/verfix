// Only allowlisted measurements cross the runner boundary. Never copy raw CLI
// errors, traces, browser content or GitHub issue bodies into the report.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const scenarios = require('../../testbed/real/scenarios');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

function assess(field, lab, previous = {}, issues = []) {
  const rows = [];
  const drafts = [];
  const history = { ...previous };
  function record(id, contract, actual, ms, command, known) {
    const key = digest([id, contract, actual]);
    const prior = previous[key];
    const issue = issues.find(i => i.number === known)
      ?? issues.find(i => i.title.includes('[vf:' + key + ']'));
    const ok = actual === 'match';
    const tracked = known && issue?.number === known && issue?.state === 'OPEN';
    const status = ok ? 'matched' : tracked ? 'known gap' : prior ? 'recurring' : 'new';
    const count = (prior?.count || 0) + 1;
    history[key] = { id, count, ms, actual };
    rows.push({ id, actual, ms, previousMs: prior?.ms, count, status, issue: issue?.number, issueState: issue?.state });
    if (!ok && !issue && !prior && drafts.length < 3) {
      drafts.push(['### [vf:' + key + '] ' + id + ': ' + actual, '',
        'Reproduce: `' + command + '`', 'Expected: ' + contract.expected + '. Observed: ' + actual + '.',
        'Reproduce on a clean runner; compare independent state and the original assertions before assigning blame. Check for related issues before publishing.'].join('\n'));
    }
  }
  if (!lab.length || !field.rows.length) throw new Error('Empty browser report');
  for (const row of lab) {
    if (!/^[a-z-]+$/.test(row.name) || !['match','false-pass','false-failure','fixture-error','wrong-diagnosis'].includes(row.outcome)) throw new Error('Invalid lab row');
    record('checkout/' + row.name, { expected: row.shouldPass ? 'pass' : 'reject', config: require('../../testbed/lab/verfix.config.json') },
      row.outcome, row.ms, 'npm run lab -- ' + row.name);
  }
  for (const row of field.rows) {
    const spec = scenarios[row.name];
    if (!Object.hasOwn(scenarios, row.name)) throw new Error('Invalid wiki row');
    const types = row.types.filter(type => /^[a-z_]+$/.test(type));
    const actual = row.ok ? 'match' : row.result.passed === true ? 'unexpected pass' :
      row.persisted === false ? 'server state mismatch' : 'unexpected verdict';
    const failure = row.result.failures?.[0];
    const known = row.result.passed === false && failure?.assertion === 'selector_count' &&
      failure.selector === '.tc-tiddler-edit-frame' && row.name === 'delete-confirm' && row.persisted === false && row.code === 1 &&
      types.length === 1 && types[0] === 'assertion_failed' ? 95 : undefined;
    const probe = row.name.startsWith('search-') && process.env.VERFIX_SEARCH_PROBE;
    const prefix = probe ? 'VERFIX_SEARCH_PROBE=' + probe + ' ' : '';
    record('wiki/' + row.name, { expected: row.expected, version: field.version, spec, types },
      actual, row.ms, prefix + 'npm run field -- ' + row.name, known);
  }
  return { rows, history, drafts, failed: rows.some(r => !['matched', 'known gap'].includes(r.status)) };
}

function main() {
  const root = '.verfix/field';
  const runs = fs.readdirSync(root).filter(n => n.startsWith('run-'));
  if (runs.length !== 1) throw new Error('Use a clean CI checkout with exactly one field run');
  const field = read(path.join(root, runs[0], 'report.json'));
  const lab = read('.verfix/lab/gate/latest.json');
  const checkNames = (rows, expected) => {
    const observed = rows.map(r => r.name).sort();
    if (JSON.stringify(observed) !== JSON.stringify(expected.sort())) throw new Error('Incomplete suite: ' + observed.join(', '));
  };
  checkNames(field.rows, Object.keys(scenarios));
  checkNames(lab, ['healthy', 'delayed', 'noop', 'rejected', 'wrong-total', 'duplicate']);
  const historyFile = '.verfix/qa-memory/history.json';
  const previous = fs.existsSync(historyFile) ? read(historyFile) : {};
  const issues = read('.verfix/qa-issues.json');
  const { rows, history, drafts, failed } = assess(field, lab, previous, issues);
  const lines = ['# Verfix daily QA', '', 'Revision: ' + process.env.GITHUB_SHA,
    '', rows.filter(r => r.status === 'matched').length + '/' + rows.length + ' outcomes matched. Known gaps are not passes.',
    '', '| Journey | Result | Observation | ms | Previous same result (ms) | Seen | Issue |',
    '|---|---|---|---:|---:|---:|---|',
    ...rows.map(r => '| ' + [r.id, r.status, r.actual, r.ms, r.previousMs ?? '—', r.count,
      r.issue ? '#' + r.issue + ' ' + r.issueState : '—'].join(' | ') + ' |'),
    '', '## Candidate issues (not posted)', '', ...drafts, drafts.length ? '' : 'No new drafts.'];
  fs.mkdirSync('.verfix/qa-memory', { recursive: true });
  fs.mkdirSync('qa-output', { recursive: true });
  fs.writeFileSync(historyFile, JSON.stringify(history));
  fs.writeFileSync('qa-output/report.md', lines.join('\n') + '\n');
  fs.writeFileSync('qa-output/metrics.json', JSON.stringify(rows, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  if (failed) process.exitCode = 1;
}

if (require.main === module) main();
module.exports = assess;
