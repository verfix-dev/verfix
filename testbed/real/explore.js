// Independent reference: no Verfix execution or Verfix assertions.
const fs = require('node:fs');
const path = require('node:path');
const { start, readNote } = require('./run');
const cases = require('./scenarios');
const { chromium } = require(require.resolve('playwright', { paths: [path.resolve(__dirname, '../../workers')] }));

async function explore() {
  const [name = 'home', file] = process.argv.slice(2);
  if (!Object.hasOwn(cases, name)) throw new Error('Unknown seed: ' + name);
  const probe = file ? require(path.resolve(file)) : null;
  if (file && typeof probe !== 'function') throw new Error('Export an async probe function');
  const root = path.resolve('.verfix/exploration');
  fs.mkdirSync(root, { recursive: true });
  const dir = fs.mkdtempSync(path.join(root, 'wiki-'));
  const { child, url } = await start(dir, [name]);
  let browser;
  try {
    browser = await chromium.launch({ env: browserEnvironment() });
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const { title, seed } = cases[name];
    await page.goto(url + (seed ? '/#' + encodeURIComponent(title) : '/'));
    await page.locator('input[type=search]').waitFor();
    const read = note => readNote(url, note);
    if (probe) {
      await probe({ page, browser, url, title, read });
    } else {
      console.log(await page.locator('body').ariaSnapshot());
      if (title) console.log('Server:', await read(title));
    }
  } finally {
    child.kill();
    await browser?.close();
  }
}

function browserEnvironment() {
  return Object.fromEntries(['HOME', 'PATH', 'TMPDIR', 'USERPROFILE', 'SystemRoot', 'TEMP', 'TMP']
    .filter(key => process.env[key]).map(key => [key, process.env[key]]));
}

explore().catch(error => { console.error(error); process.exitCode = 1; });
