const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { connect } = require('../public/js/native.js');

/** Stands in for the Android side: keeps what it was sent and answers when told to. */
function fakeApp() {
  const sent = [];
  const port = { postMessage: (text) => sent.push(JSON.parse(text)) };
  return { sent, native: connect(port), answer: (id, ok) => port.onmessage({ data: JSON.stringify({ id, ok }) }) };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

test('native: files arrive whole, with their name and type', async () => {
  const { sent, native, answer } = fakeApp();
  const bytes = Uint8Array.from({ length: 100000 }, (_, i) => (i * 7) % 256);
  const done = native.save(new File([bytes], 'loan-summary.pdf', { type: 'application/pdf' }));
  await settle();
  assert.deepEqual([sent[0].action, sent[0].name, sent[0].type], ['save', 'loan-summary.pdf', 'application/pdf']);
  assert.deepEqual(new Uint8Array(Buffer.from(sent[0].data, 'base64')), bytes);
  answer(sent[0].id, true);
  assert.equal(await done, true);
  const text = native.open(new File(['₹ ગુજરાતી'], 'a.ics', { type: 'text/calendar' }));
  await settle();
  assert.equal(Buffer.from(sent[1].data, 'base64').toString('utf8'), '₹ ગુજરાતી');
  answer(sent[1].id, false);
  assert.equal(await text, false);
});

test('native: answers go to the right request, whatever the order', async () => {
  const { sent, native, answer } = fakeApp();
  const a = native.copy('one'), b = native.print('My loans');
  answer(sent[1].id, false); answer(sent[0].id, true); answer(99, true); answer(sent[0].id, false);
  assert.deepEqual([await a, await b], [true, false]);
});

test('native: the app and the page agree on the actions, the address and the files', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
  const kotlin = '../../android/app/src/main/java/io/github/harshalgala/interestcalculator/';
  const js = read('../public/js/native.js'), app = read(`${kotlin}PageBridge.kt`);
  const asked = [...js.matchAll(/(?:ask|withFile)\('(\w+)'/g)].map((m) => m[1]).sort();
  const handled = [...app.matchAll(/^\s*"(\w+)" ->/gm)].map((m) => m[1]).sort();
  assert.deepEqual(handled, asked);
  assert.match(read(`${kotlin}MainActivity.kt`), /"AndroidApp"/);
  assert.match(read('../../android/app/build.gradle.kts'), /\.\.\/\.\.\/web\/public/);
  // It loads before app.js, which reads window.Native once.
  const html = read('../public/index.html');
  assert.ok(html.indexOf('js/native.js') > 0 && html.indexOf('js/native.js') < html.indexOf('js/app.js'));
});
