const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../public/js/report.js');

/* A canvas that only measures: every character is 0.56 of the font size wide. */
function fakeCtx() {
  const ctx = { font: '10px x', measureText: (s) => ({ width: [...s].length * 0.56 * parseFloat(ctx.font.match(/([\d.]+)px/)[1]) }) };
  return new Proxy(ctx, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
}
const step = (i) => ({ when: i ? 'Every 3 months' : 'Always', keep: !i, save: i ? 'On its own: saves ₹2,57,895.93 · 3 yrs sooner' : '', runs: [['Put ', false], ['Yearly bonus', true], [' toward ', false], [`Loan ${i}`, true], [' then ', false], ['Another loan with a longer name', true], [` each year: ₹1,00,000.00 a year, ₹3,00,000.00 in all, step ${i}.`, false]] });
function sample({ loans = 2, steps = 5, plan = true, name = 'Loan' } = {}) {
  const days = Array.from({ length: 120 }, (_, i) => 20820 + i * 30);
  const line = (k) => days.map((_, i) => Math.max(0, 1500000 - i * k));
  return {
    title: 'Loans and payoff plan', app: 'Interest & Loan Calculator', url: 'https://example.com/calc/', name: 'Asha', date: '27 Dec 2026', example: false,
    facts: ['Owed today', 'Next payment', 'Debt-free on', 'Interest from today'].map((label) => ({ label, value: '₹1,27,18,01,385.45', sub: 'of ₹2,00,00,00,000.00 borrowed' })),
    loans: Array.from({ length: loans }, (_, i) => ({ name: `${name} ${i + 1}`, how: 'Principal + interest · 11.75% from 21 Jun 2027', color: '#000', cells: ['₹50,00,00,000.00', '10.25%', '₹50,00,00,000.00', '₹1,01,38,197.14', '1 May 2033'] })),
    total: ['₹2,00,00,00,000.00', '', '₹1,27,18,01,385.45', '₹2,18,14,327.78', '1 Apr 2034'], loansNote: 'These figures include the plan.',
    disclaimer: 'Estimates only.',
    plan: plan ? { headline: 'Save ₹13,81,23,508.87', sub: 'in interest, and finish 3 yrs sooner', compare: [['Interest from today', '₹62,29,16,846.64', '₹48,47,93,337.78'], ['Tax saved on it', '₹8,73,600.00', '₹4,36,800.00'], ['Debt-free on', '1 Apr 2034', '1 Apr 2031']], steps: Array.from({ length: steps }, (_, i) => step(i)) } : null,
    chart: { days, series: [{ name: 'Without the plan', color: '--v7', dash: true, values: line(12000) }, { name: 'With the plan', color: '--v3', values: line(20000) }], money: (v) => `₹${v / 1e5}L`, month: () => 'Jan 2027' },
  };
}
/** Everything inside the page's margins, and no two texts on top of each other. */
function checkPage(page, [W, H]) {
  for (const t of page.text) assert.ok(t.x >= 35.9 && t.x + t.w <= W - 35.9 && t.y - t.size > 0 && t.y < H - 12, `off the page: ${t.s}`);
  for (let i = 0; i < page.text.length; i++) for (let j = i + 1; j < page.text.length; j++) {
    const a = page.text[i], b = page.text[j];
    const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), y = Math.min(a.y, b.y) - Math.max(a.y - a.size * 0.7, b.y - b.size * 0.7);
    assert.ok(x < 0.5 || y < 0.5, `"${a.s}" and "${b.s}" overlap`);
  }
}

test('report: always one page, nothing off the page or overlapping', () => {
  for (const size of Object.values(R.PAPER)) for (const loans of [1, 2, 5, 9, 30]) for (const steps of [1, 4, 8, 20]) for (const plan of [true, false]) {
    const page = R.draw(fakeCtx(), sample({ loans, steps, plan, name: 'Homeloanwithaverylongnamewithoutspaces' }), size);
    assert.ok(page.fits, `${loans} loans, ${steps} steps`);
    checkPage(page, size);
    assert.ok(page.text.some((t) => t.s === 'What you owe over time'));
  }
});

test('report: says what it left out, and keeps the total', () => {
  const page = R.draw(fakeCtx(), sample({ loans: 30, steps: 20 })), words = page.text.map((t) => t.s);
  assert.ok(page.loans < 30 && page.steps < 20);
  assert.ok(words.includes(`and ${30 - page.loans} more loans, included in the total`));
  assert.ok(words.includes(`and ${20 - page.steps} more steps in the app`));
  assert.ok(words.includes('Total'));
  const small = R.draw(fakeCtx(), sample({ loans: 3, steps: 4 }));
  assert.deepEqual([small.loans, small.steps], [3, 4]);
  assert.ok(!small.text.some((t) => /more/.test(t.s)));
});

test('report: example numbers are marked', () => {
  const marks = (d) => R.draw(fakeCtx(), d).text.filter((t) => t.s === 'Example numbers').length;
  const d = sample();
  assert.equal(marks(d), 0);
  assert.equal(marks({ ...d, example: true }), 1);
  assert.equal(marks({ ...d, plan: { ...d.plan, example: true } }), 1);
});

test('report: axis marks', () => {
  assert.deepEqual(R.ticks(1500000), [0, 500000, 1000000, 1500000]);
  assert.deepEqual(R.ticks(0), [0]);
  assert.ok(R.ticks(1.1e9).at(-1) >= 1.1e9 && R.ticks(1.1e9).length <= 5);
  const day = (s) => Date.parse(s) / 86400000, iso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
  const long = R.timeTicks(day('2026-12-27'), day('2046-12-01'));
  assert.equal(long.years, true);
  assert.ok(long.days.length >= 3 && long.days.length <= 9 && long.days.every((d) => iso(d).endsWith('-01-01')), long.days.map(iso).join());
  const short = R.timeTicks(day('2026-12-27'), day('2027-07-01'));
  assert.deepEqual([short.years, iso(short.days[0]), iso(short.days.at(-1))], [false, '2027-01-01', '2027-07-01']);
});

test('report: the PDF is well formed and its words can be read back', () => {
  const page = R.draw(fakeCtx(), { ...sample(), name: 'આશા પટેલ (₹) \\' });
  const jpeg = Uint8Array.from({ length: 5000 }, (_, i) => (i * 37) % 256);
  const bytes = R.pdf({ jpeg, px: [100, 141], size: R.PAPER.a4, text: page.text, link: page.link, title: 'Loans – ₹' });
  const s = Buffer.from(bytes).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4') && s.endsWith('%%EOF\n'));
  // Every object is where the table says it is, and every stream is as long as it says.
  const xref = +s.match(/startxref\n(\d+)/)[1];
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const offsets = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => +m[1]);
  assert.equal(offsets.length, 10);
  offsets.forEach((o, i) => assert.ok(s.startsWith(`${i + 1} 0 obj\n`, o)));
  let streams = 0;
  for (const o of offsets) {
    const m = s.slice(o).match(/^\d+ 0 obj\n<<[^\n]*\/Length (\d+) >>\nstream\n/);
    if (m) { streams++; assert.ok(s.startsWith('\nendstream', o + m[0].length + +m[1])); }
  }
  assert.equal(streams, 4);
  // Turn the codes back into words with the table in the file.
  const map = new Map([...s.matchAll(/^<(..)> <((?:[0-9A-F]{4})+)>$/gm)].map((m) => [m[1], m[2].match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')]));
  const words = [...s.matchAll(/<([0-9A-F]+)> Tj/g)].map((m) => m[1].match(/../g).map((c) => map.get(c)).join(''));
  assert.deepEqual(words, page.text.map((t) => t.s));
  assert.ok(words.includes('આશા પટેલ (₹) \\'));
});

test('report: loan colours match the light theme', () => {
  const css = fs.readFileSync(path.join(__dirname, '../public/css/styles.css'), 'utf8').split('prefers-color-scheme: dark')[0];
  for (const [name, value] of Object.entries(R.SERIES)) assert.equal(css.match(new RegExp(`${name}: (#\\w+)`))[1], value, name);
});

test('report: the file is available offline', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '../public/sw.js'), 'utf8'), /'js\/report\.js'/);
});
