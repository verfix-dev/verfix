const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn, execFile } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const cases = require('./scenarios');

// Never inherit provider keys, account tokens or remote runner settings.
const env = { CI: 'true', VERFIX_TELEMETRY: 'off' };
for (const key of ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'PLAYWRIGHT_BROWSERS_PATH']) {
  if (process.env[key]) env[key] = process.env[key];
}
const root = path.resolve('.verfix/field');
const wikiBin = require.resolve('tiddlywiki/tiddlywiki.js');
const cli = path.resolve(__dirname, '../../cli/dist/index.js');
const version = require('tiddlywiki/package.json').version;

async function start(dir, names) {
  const wiki = path.join(dir, 'wiki');
  fs.cpSync(path.join(path.dirname(wikiBin), 'editions/server'), wiki, { recursive: true });
  fs.mkdirSync(path.join(wiki, 'tiddlers'), { recursive: true });
  for (const name of names) {
    const { seed, title } = cases[name];
    if (seed) fs.writeFileSync(path.join(wiki, 'tiddlers', title + '.tid'), 'title: ' + title + '\n\n' + seed);
  }
  const socket = net.createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const url = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, [wikiBin, wiki, '--listen', 'host=127.0.0.1', 'port=' + port],
    { env, stdio: ['ignore', 'ignore', 'inherit'] });
  try {
    for (let i = 0; i < 100 && child.exitCode === null; i++) {
      await delay(150);
      const response = await fetch(url + '/status', { signal: AbortSignal.timeout(1000) }).catch(() => null);
      if (response?.ok && (await response.json()).tiddlywiki_version === version) return { child, url };
    }
    throw new Error('Wiki did not become ready');
  } catch (error) {
    child.kill();
    throw error;
  }
}

async function readNote(url, title) {
  const response = await fetch(url + '/recipes/default/tiddlers/' + encodeURIComponent(title),
    { signal: AbortSignal.timeout(3000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Readback failed: ' + response.status);
  return response.json();
}

async function check(name, url, dir) {
  const spec = cases[name];
  const cwd = path.join(dir, name);
  fs.mkdirSync(cwd);
  const target = url + (spec.seed ? '/#' + spec.title : '/');
  const config = spec.config ?? JSON.stringify({ baseUrl: target, mode: 'strict',
    flows: [{ id: name, steps: spec.steps, assertions: spec.assertions }] }, null, 2);
  fs.writeFileSync(path.join(cwd, 'verfix.config.json'), config);
  if (spec.title && ((await readNote(url, spec.title))?.text ?? null) !== (spec.seed ?? null)) {
    throw new Error('Incorrect starting data: ' + name);
  }
  const args = [cli, 'run', '--url', target, '--flow', name, '--timeout', '4500', '--output', 'json', '--quiet'];
  const start = Date.now();
  const { code, stdout, stderr } = await new Promise(resolve => {
    execFile(process.execPath, args, { cwd, timeout: 45000, env },
      (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, stderr }));
  });
  const ms = Date.now() - start;
  fs.writeFileSync(path.join(cwd, 'stderr.log'), stderr);
  let result;
  try { result = JSON.parse(stdout); } catch { result = {}; }
  const types = (result.failures || []).map(f => f.type);
  const expected = spec.error || spec.failure || 'pass';
  let ok = spec.error ? code === 2 && result.error === spec.error :
    spec.failure ? code === 1 && result.passed === false && types.includes(spec.failure) :
    code === 0 && result.passed === true;
  if (name === 'ambiguous-search') {
    ok = ok && result.failures.some(f => /multiple elements/i.test(f.fix_hint));
  }
  let persisted;
  if (spec.title) {
    const actual = await readNote(url, spec.title);
    persisted = (actual?.text ?? null) === spec.after && (!spec.tag || actual?.tags === spec.tag);
    ok = ok && persisted;
  }
  return { name, expected, ok, ms, bytes: Buffer.byteLength(stdout), code, persisted, types, result };
}

async function main() {
  const args = process.argv.slice(2);
  const names = args.length && !args.includes('--all') ? [...new Set(args)] :
    Object.keys(cases).filter(n => args.includes('--all') || !cases[n].probe);
  if (names.some(n => !Object.hasOwn(cases, n))) throw new Error('Unknown scenario');
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, 'run-'));
  console.log('Evidence:', dir);
  const { child, url } = await start(dir, names);
  const rows = [];
  try {
    for (const name of names) {
      const row = await check(name, url, dir);
      rows.push(row);
      console.log(name, row.ok ? 'OK' : 'GAP', row.ms + 'ms', row.bytes + 'B', row.types.join(','));
      fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify({ version, rows }, null, 2));
      if (!row.ok) {
        process.exitCode = 1;
        const lines = ['# [Field] ' + name + ' — investigate mismatch', '',
          'TiddlyWiki ' + version + ' / Verfix ' + require('../../cli/package.json').version,
          'Reproduce: npm run field -- ' + name, 'Expected: ' + row.expected,
          'Observed: exit ' + row.code + ', passed=' + row.result.passed + ', types=' + row.types.join(','),
          'Server state matched: ' + (row.persisted ?? 'not checked'), 'Time: ' + row.ms + ' ms',
          'Triage: unverified. Check the app independently before assigning blame.',
          'Acceptance: replay unchanged on a fresh wiki and run all controls.'];
        fs.writeFileSync(path.join(dir, name + '.md'), lines.join('\n') + '\n');
      }
    }
  } finally {
    child.kill();
  }
}

if (require.main === module) {
  main().catch(error => { console.error(error); process.exitCode = 2; });
}

module.exports = { start, readNote };
