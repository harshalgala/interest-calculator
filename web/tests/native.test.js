const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../public/js/calc.js');
const R = require('../public/js/reminders.js');
const { connect, iosPort, SITE } = require('../public/js/native.js');

/** Stands in for the app's side: keeps what it was sent and answers when told to. */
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
  const text = native.calendar(new File(['₹ ગુજરાતી'], 'a.ics', { type: 'text/calendar' }));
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

test('native: the iPhone app’s promises are answered like Android’s messages', async () => {
  const sent = [];
  const native = connect(iosPort({ postMessage: async (text) => { const r = JSON.parse(text); sent.push(r); return JSON.stringify({ id: r.id, ok: r.action === 'copy' }); } }), { platform: 'ios', device: 'phone' });
  assert.deepEqual([native.platform, native.device], ['ios', 'phone']);
  assert.deepEqual([await native.copy('a'), await native.print('b')], [true, false]);
  assert.deepEqual(sent.map((r) => r.action), ['copy', 'print']);
});

const read = (f) => fs.readFileSync(path.join(__dirname, '../..', f), 'utf8');
const KOTLIN = 'android/app/src/main/java/io/github/harshalgala/interestcalculator/';
const SWIFT = 'ios/LoanCalculator/';

test('native: both apps know every action the page asks for', () => {
  const names = (text, find) => [...text.matchAll(find)].map((m) => m[1]).sort();
  const asked = names(read('web/public/js/native.js'), /(?:ask|withFile)\('(\w+)'/g);
  assert.ok(asked.length > 4);
  assert.deepEqual(names(read(`${KOTLIN}bridge/PageBridge.kt`), /^\s*"(\w+)" ->/gm), asked);
  assert.deepEqual(names(read(`${SWIFT}Bridge/PageBridge.swift`), /^\s*case "(\w+)":/gm), asked);
});

test('native: both apps use the same names, address and files as the page', () => {
  const js = read('web/public/js/native.js');
  assert.ok(js.includes('root.AndroidApp') && read(`${KOTLIN}page/Page.kt`).includes('"AndroidApp"'));
  assert.ok(js.includes('messageHandlers?.IOSApp') && read(`${SWIFT}Page/PageViewController.swift`).includes('name: "IOSApp"'));
  assert.ok(read(`${KOTLIN}page/Page.kt`).includes(`"${SITE}"`));
  assert.match(read('android/app/build.gradle.kts'), /\.\.\/\.\.\/web\/public/);
  assert.match(read('ios/LoanCalculator.xcodeproj/project.pbxproj'), /lastKnownFileType = folder; name = public; path = \.\.\/web\/public;/);
  // The iPhone app only gives out types it knows.
  const known = [...read(`${SWIFT}Page/PageFiles.swift`).matchAll(/^\s*"(\w+)": "\w+\//gm)].map((m) => m[1]);
  const files = fs.readdirSync(path.join(__dirname, '../public'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  for (const f of files) assert.ok(known.includes(path.extname(f.name).slice(1)), f.name);
  // It loads before the scripts that use it.
  const html = read('web/public/index.html');
  const at = (name) => html.indexOf(`js/${name}`);
  assert.ok(at('native.js') > 0 && at('native.js') < at('cloud.js') && at('native.js') < at('app.js'));
});

test('native: both apps have the same version and build number', () => {
  const android = read('android/app/build.gradle.kts'), ios = read('ios/LoanCalculator.xcodeproj/project.pbxproj');
  for (const [inAndroid, inIos] of [[/versionName = "([\d.]+)"/, /MARKETING_VERSION = ([\d.]+);/g], [/versionCode = (\d+)/, /CURRENT_PROJECT_VERSION = (\d+);/g]]) {
    assert.deepEqual([...new Set([...ios.matchAll(inIos)].map((m) => m[1]))], [inAndroid.exec(android)[1]]);
  }
});

test('native: the calendar file the iPhone app’s own tests read is what the page makes', () => {
  const day = C.dayNum;
  const items = [
    { uid: 'abcd1234-20270101@interest-calculator', day: day('2026-12-31'), minute: 540 },
    { uid: 'abcd1234-20270201@interest-calculator', day: day('2027-01-31'), minute: 1430 },
  ];
  const text = R.ics(items, {
    title: () => 'Home, car; ગાડી: ₹1,321.51 due 1 Jan 2027',
    details: () => 'Home, car; ગાડી: ₹1,321.51 (interest ₹849.32 + principal ₹472.19)\nA \\ and a very long line that has to be folded because it is much longer than 75 bytes.',
    url: SITE, at: new Date(Date.UTC(2026, 11, 27)),
  });
  assert.equal(text, read('ios/LoanCalculatorTests/reminders.ics'));
});
