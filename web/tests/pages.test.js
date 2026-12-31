const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '../public');
const read = (f) => fs.readFileSync(path.join(PUBLIC, f), 'utf8');
const html = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)" defer/g)].map((m) => m[1]);
const pages = fs.readdirSync(path.join(PUBLIC, 'js/pages')).map((f) => path.basename(f, '.js')).sort();

test('pages: every button in the menu has its page, in its own file', () => {
  const tabs = [...html.matchAll(/data-tab="(\w+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(pages, tabs);
  for (const name of pages) {
    const js = read(`js/pages/${name}.js`);
    assert.deepEqual([...js.matchAll(/<section class="panel" id="panel-(\w+)"[^>]*>/g)].map((m) => m[1]), [name]);
    assert.match(js, /<section class="panel"[^>]* hidden>/, `${name} starts hidden: app.js shows the page that is open`);
  }
});

test('pages: they are in the page before app.js looks for them', () => {
  for (const name of pages) {
    const at = scripts.indexOf(`js/pages/${name}.js`);
    assert.ok(at >= 0 && at < scripts.indexOf('js/app.js'), name);
  }
});

test('pages: no id is used twice', () => {
  const ids = [html, ...pages.map((n) => read(`js/pages/${n}.js`))].flatMap((t) => [...t.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('offline: every file of the website is kept for use without a connection', () => {
  const kept = [.../ASSETS = \[([\s\S]*?)\];/.exec(read('sw.js'))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = fs.readdirSync(PUBLIC, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => path.relative(PUBLIC, path.join(f.parentPath, f.name)).split(path.sep).join('/'));
  const unused = ['sw.js', 'icons/icon-maskable-512.png']; // the browser keeps the first itself, and uses the second only to install the app
  const onUse = files.filter((f) => f.startsWith('vendor/letter/')); // kept once someone reads a loan letter: see sw.js
  assert.ok(onUse.length > 5);
  assert.deepEqual(kept.filter((f) => f !== './').sort(), files.filter((f) => !unused.includes(f) && !onUse.includes(f) && !f.endsWith('LICENSE.md')).sort());
});

test('loan letters: every file the reader asks for is there', () => {
  const js = read('js/letter-read.js');
  const asked = [...js.matchAll(/file\('([\w.-]+)'\)/g)].map((m) => m[1]);
  assert.ok(asked.length >= 5);
  for (const f of [...asked, 'eng.traineddata', 'hin.traineddata', 'guj.traineddata', 'jbig2.wasm', 'openjpeg.wasm']) assert.ok(fs.existsSync(path.join(PUBLIC, 'vendor/letter', f)), f);
  // Android's build tools would unpack a .gz file and drop the ending, so the app couldn't find it.
  assert.deepEqual(fs.readdirSync(path.join(PUBLIC, 'vendor/letter')).filter((f) => f.endsWith('.gz')), []);
});
