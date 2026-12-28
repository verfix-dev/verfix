// Rebuild the local queue from immutable run reports. No account or network access.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve('.verfix/field');
const queue = path.join(root, 'queue');
fs.mkdirSync(queue, { recursive: true });
const reports = fs.readdirSync(root).filter(name => name.startsWith('run-'))
  .map(name => path.join(root, name, 'report.json')).filter(file => fs.existsSync(file))
  .sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs);
const tickets = new Map();
for (const file of reports) {
  const { version, rows } = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const row of rows) {
    const run = path.dirname(file);
    if (!/^[a-zA-Z0-9_-]+$/.test(row.name)) throw new Error('Invalid case name');
    const contract = fs.readFileSync(path.join(run, row.name, 'verfix.config.json'), 'utf8')
      .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:PORT');
    const hash = createHash('sha256').update(contract).digest('hex').slice(0, 12);
    const id = [version, row.name, row.expected, hash].join('-');
    if (!/^[a-zA-Z0-9_.-]+$/.test(id)) throw new Error('Invalid report ID');
    if (!tickets.has(id) && row.ok) continue;
    if (!tickets.has(id)) tickets.set(id, { history: [] });
    const ticket = tickets.get(id);
    if (!row.ok) ticket.draft = fs.readFileSync(path.join(run, row.name + '.md'), 'utf8');
    ticket.status = row.ok ? 'needs independent verification' : 'needs triage';
    ticket.history.push('- ' + path.basename(run) + ': ' + (row.ok ? 'matched' : 'mismatch') + ' (' + row.ms + ' ms)');
  }
}
const index = ['# Current field findings', ''];
for (const [id, ticket] of tickets) {
  const body = [ticket.draft, 'Status: ' + ticket.status, '', '## Local evidence', ...ticket.history];
  fs.writeFileSync(path.join(queue, id + '.md'), body.join('\n') + '\n');
  index.push('- [' + id + '](./' + id + '.md): ' + ticket.status);
  console.log(id, ticket.status);
}
fs.writeFileSync(path.join(queue, 'README.md'), index.join('\n') + '\n');
console.log(tickets.size, 'unique findings from', reports.length, 'reports');
