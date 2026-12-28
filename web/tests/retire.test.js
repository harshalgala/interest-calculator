const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const base = { ask: 'last', corpus: 10000000, spend: 50000, years: 30, stopIn: 20, saved: 1000000, inflation: 5, shock: 0, low: 5, mid: 10, high: 15 };
const nominal = (r) => 1200 * ((1 + r / 100) ** (1 / 12) - 1);

test('retire: with no return or inflation the money lasts corpus / spending', () => {
  const r = C.retire({ ...base, corpus: 120000, spend: 1000, inflation: 0, low: 0, mid: 0, high: 0 });
  assert.equal(r.mid.value, 120);
  near(r.mid.rows[119].balance, 0);
  assert.equal(C.retire({ ...base, corpus: 120500, spend: 1000, inflation: 0, low: 0, mid: 0, high: 0 }).mid.value, 120, 'a part payment is not a full month');
});

test('retire: lasts as long as walking through it by hand says', () => {
  for (const [rate, inflation] of [[6, 6], [8, 6], [10, 6], [5, 5], [-3, 2]]) {
    const i = (1 + rate / 100) ** (1 / 12) - 1;
    let bal = 1e7, k = 0;
    for (;;) { const w = 50000 * (1 + inflation / 100) ** Math.floor(k / 12); if (bal < w) break; bal = (bal - w) * (1 + i); k++; }
    assert.equal(C.retire({ ...base, inflation, low: rate, mid: rate, high: rate }).mid.value, k, `${rate}%`);
  }
});

test('retire: matches the Savings engine while there is money, then stops at zero', () => {
  const r = C.retire({ ...base, low: 8, mid: 8, high: 8, inflation: 6 }).mid;
  const s = C.compound({ initial: 1e7, rate: nominal(8), years: 30, compoundFreq: 'monthly', contribution: -50000, contribFreq: 'monthly', contribTiming: 'start', contribChangeType: 'percent', contribChangeValue: 6 });
  assert.equal(r.value, s.months.findIndex((m) => m.balance < 0), 'the first withdrawal that can’t be paid');
  for (const m of [0, 11, 12, 119, r.value - 1]) near(r.rows[m].balance, s.months[m].balance);
  assert.ok(s.months[300].balance < 0);
  assert.ok(r.rows.every((x) => x.balance >= 0));
  assert.equal(r.rows[300].balance, 0);
  assert.equal(r.rows[300].withdrawn, 0);
});

test('retire: money that outgrows the spending never runs out', () => {
  const r = C.retire(base);
  assert.equal(r.high.value, null);
  assert.ok(r.low.value < r.mid.value);
});

test('retire: the monthly amount uses the money up exactly on time', () => {
  for (const shock of [0, 20]) {
    const r = C.retire({ ...base, ask: 'income', shock });
    for (const k of ['low', 'mid', 'high']) {
      assert.equal(r[k].rows.length, 360);
      assert.equal(r[k].lasts, null);
      near(r[k].rows.at(-1).balance, 0);
      const again = C.retire({ ...base, spend: r[k].value * 0.99999, shock, low: r[k].rate, mid: r[k].rate, high: r[k].rate });
      assert.ok(again.mid.value === null || again.mid.value >= 360);
      assert.equal(C.retire({ ...base, spend: r[k].value * 1.00001, shock, low: r[k].rate, mid: r[k].rate, high: r[k].rate }).mid.value, 359);
    }
    assert.ok(r.low.value < r.mid.value && r.mid.value < r.high.value);
  }
  // The return equals inflation: every yearly block costs the same, so it is close to corpus / months.
  near(C.retire({ ...base, ask: 'income', inflation: 0, low: 0, mid: 0, high: 0 }).mid.value, 1e7 / 360);
});

test('retire: what is needed pays for the whole retirement, and the saving gets there', () => {
  const r = C.retire({ ...base, ask: 'need', saved: 100000 });
  near(r.first, 50000 * 1.05 ** 20);
  for (const k of ['low', 'mid', 'high']) {
    const c = r[k];
    near(c.rows[239].balance, c.value, 1);          // built up by the day work stops
    near(c.rows.at(-1).balance, 0, 1);              // and used up at the end
    near(c.valueToday, c.value / 1.05 ** 20);
    const back = C.retire({ ...base, corpus: c.value, spend: r.first * 0.99999, low: c.rate, mid: c.rate, high: c.rate });
    assert.ok(back.mid.value === null || back.mid.value >= 360);
    const s = C.sip({ monthly: c.invest, initial: 100000, years: 20, stepPct: 0, low: c.rate, mid: c.rate, high: c.rate });
    near(s.mid.value, c.value, 1);                  // SIP returns agrees
  }
  assert.ok(r.low.value > r.mid.value && r.low.invest > r.mid.invest);
});

test('retire: stopping now, or with enough already', () => {
  const now = C.retire({ ...base, ask: 'need', stopIn: 0 });
  assert.equal(now.mid.invest, 0);
  near(now.mid.gap, now.mid.value - 1000000);
  near(now.mid.rows.at(-1).balance, 0, 1);
  const rich = C.retire({ ...base, ask: 'need', saved: 1e9 });
  assert.equal(rich.mid.reached, true);
  assert.equal(rich.mid.invest, 0);
  assert.ok(rich.mid.rows.at(-1).balance > 0);
});

test('retire: a fall in the first year hurts, and only touches that year', () => {
  const ok = C.retire(base), bad = C.retire({ ...base, shock: 20 });
  assert.ok(bad.mid.value < ok.mid.value);
  assert.equal(C.retire(base).solve(10, 20).value, bad.mid.value);
  const r = C.drawdown({ start: 1000, invest: 0, investMonths: 0, withdraw: 0, rate: 10, inflation: 0, shock: 20, months: 24 });
  near(r.rows[11].balance, 800); near(r.rows[23].balance, 880);
  const n = C.retire({ ...base, ask: 'need', shock: 20 });
  assert.ok(n.mid.value > C.retire({ ...base, ask: 'need' }).mid.value);
  near(n.mid.rows[239].balance, n.mid.value, 1);
});

test('retire: rows add up, in money of the day and in today’s money', () => {
  const r = C.retire({ ...base, ask: 'need' }).mid, years = C.drawdownYears(r.rows);
  assert.equal(years.length, 50);
  for (const real of [false, true]) {
    let bal = 1000000;
    for (const y of years) { const x = real ? y.today : y; bal += x.invested - x.withdrawn + x.interest; near(x.balance, bal, 0.5); }
  }
  near(years[19].today.balance, r.valueToday, 1);
  near(years[20].today.withdrawn, 12 * 50000, 12 * 50000 * 0.03); // spending in today's prices stays about level
  assert.equal(C.drawdownYears(r.rows, 18).length, 2);
  assert.equal(C.drawdownYears(r.rows, 18)[1].partial, true);
});

test('retire: says what is missing, and orders the returns', () => {
  assert.equal(C.retire({ ...base, corpus: '' }).error, 'corpus');
  assert.equal(C.retire({ ...base, spend: 0 }).error, 'spend');
  assert.equal(C.retire({ ...base, ask: 'income', years: '' }).error, 'years');
  assert.equal(C.retire({ ...base, ask: 'income', spend: '' }).error, undefined);
  assert.equal(C.retire({ ...base, ask: 'need', corpus: '', stopIn: 101 }).error, 'stop');
  assert.equal(C.retire({ ...base, ask: 'need', low: -100 }).error, 'rate');
  const r = C.retire({ ...base, low: 15, high: 5 });
  assert.equal(r.reordered, true);
  assert.deepEqual([r.low.rate, r.mid.rate, r.high.rate], [5, 10, 15]);
});

test('accounts: the newest migration allows the same types as schema.sql', () => {
  const dir = path.join(__dirname, '../../supabase');
  const types = (f) => fs.readFileSync(path.join(dir, f), 'utf8').match(/type in \(([^)]+)\)/)[1].match(/\w+/g).sort();
  const newest = fs.readdirSync(path.join(dir, 'migrations')).sort().at(-1);
  assert.deepEqual(types(`migrations/${newest}`), types('schema.sql'));
});
