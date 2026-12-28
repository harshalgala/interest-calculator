const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const base = { monthly: 5000, initial: 0, years: 10, stepPct: 0, low: 5, mid: 10, high: 15 };

test('sip: each case matches the SIP formula, investing at the start of each month', () => {
  const r = C.sip(base);
  for (const [k, rate] of [['low', 5], ['mid', 10], ['high', 15]]) {
    const i = (1 + rate / 100) ** (1 / 12) - 1;
    near(r[k].value, (5000 * ((1 + i) ** 120 - 1) / i) * (1 + i));
    near(r[k].gain, r[k].value - 600000);
    assert.equal(r[k].rate, rate);
  }
  near(r.invested, 600000);
});

test('sip: a one-time investment grows by exactly the yearly return', () => {
  const r = C.sip({ ...base, monthly: 0, initial: 1000, years: 3, low: -10, mid: 0, high: 12 });
  near(r.low.value, 1000 * 0.9 ** 3); near(r.mid.value, 1000); near(r.high.value, 1000 * 1.12 ** 3);
  assert.ok(r.low.gain < 0);
});

test('sip: a yearly rise, added up month by month', () => {
  const r = C.sip({ ...base, initial: 20000, stepPct: 10, years: 3 });
  const i = 1.1 ** (1 / 12) - 1;
  let bal = 20000, put = 20000;
  for (let m = 0; m < 36; m++) { const a = 5000 * 1.1 ** Math.floor(m / 12); put += a; bal = (bal + a) * (1 + i); }
  near(r.mid.value, bal); near(r.invested, put); near(r.monthlyLast, 5000 * 1.1 ** 2);
});

test('sip: the range is always in order, year by year', () => {
  const r = C.sip({ ...base, low: 15, mid: 5, high: 10 });
  assert.equal(r.reordered, true);
  assert.equal(C.sip(base).reordered, false);
  assert.deepEqual([r.low.rate, r.mid.rate, r.high.rate], [5, 10, 15]);
  for (const rows of [r.rows.years, r.rows.months]) for (const x of rows) assert.ok(x.low <= x.mid && x.mid <= x.high);
  near(r.rows.years.at(-1).mid, r.mid.value);
  near(r.rows.years.at(-1).invested, r.invested);
  assert.equal(r.rows.months.length, 120);
});

test('sip: each row counts only the months in it', () => {
  const r = C.sip(base);
  assert.deepEqual(r.rows.years.map((x) => Math.round(x.invested)), Array.from({ length: 10 }, (_, i) => 60000 * (i + 1)));
  assert.deepEqual(r.rows.months.slice(0, 3).map((x) => Math.round(x.invested)), [5000, 10000, 15000]);
  const i = 1.1 ** (1 / 12) - 1;
  near(r.rows.years[0].mid, (5000 * ((1 + i) ** 12 - 1) / i) * (1 + i));
});

test('savings: deposits at the start of a period are listed in that period', () => {
  const p = { initial: 1000, rate: 6, years: 2, contribution: 100, contribFreq: 'monthly', compoundFreq: 'monthly', inflation: 5 };
  const r = C.compound({ ...p, contribTiming: 'start' });
  assert.deepEqual(r.years.map((x) => Math.round(x.deposits)), [1200, 1200]);
  assert.ok(r.months.every((x) => Math.round(x.deposits) === 100));
  near(r.years.at(-1).balance, r.futureValue);
  for (const x of r.years) near(x.balance, x.cumNet + x.cumInterest);
  near(r.years.at(-1).today.balance, r.today.futureValue);
  // Each quarter's withdrawal, in the quarter it starts
  const q = C.compound({ ...p, contribution: -50, contribFreq: 'quarterly', contribTiming: 'start' });
  assert.deepEqual(q.years.map((x) => Math.round(x.withdrawals)), [200, 200]);
});

test('sip: today’s money', () => {
  const r = C.sip({ ...base, inflation: 5 });
  near(r.mid.today.value, r.mid.value / 1.05 ** 10);
  near(r.low.today.gain, 0, 1e-6); // growing as fast as prices
  let put = 0; for (let m = 0; m < 120; m++) put += 5000 / 1.05 ** (m / 12);
  near(r.investedToday, put);
  near(r.rows.years.at(-1).today.mid, r.mid.today.value);
});

test('sip: says what is missing, and part years work', () => {
  assert.equal(C.sip({ ...base, monthly: '', initial: '' }).error, 'amount');
  assert.equal(C.sip({ ...base, years: '' }).error, 'years');
  assert.equal(C.sip({ ...base, years: 101 }).error, 'years');
  assert.equal(C.sip({ ...base, high: 1e9, years: 100 }).error, 'rate');
  near(C.sip({ ...base, years: 1.5 }).invested, 90000);
  near(C.sip({ ...base, low: -200 }).low.value, 0);
});
