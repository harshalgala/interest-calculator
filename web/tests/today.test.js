const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const save = { initial: 10000, rate: 8, years: 10, months: 0, compoundFreq: 'monthly', contribution: 100, contribFreq: 'monthly' };

test('today: without inflation nothing is converted', () => {
  assert.equal(C.compound(save).today, null);
  assert.equal(C.simple({ principal: 100, rate: 5, years: 2 }).today, null);
  assert.equal(C.priceLevel(0, 10), 1);
  assert.equal(C.priceLevel(5, -3), 1, 'the past counts as today');
  near(C.priceLevel(5, 10), 1.628895, 1e-6);
});

test('today: savings convert each deposit on its own date', () => {
  for (const timing of ['end', 'start']) {
    const plain = C.compound({ ...save, contribTiming: timing });
    const r = C.compound({ ...save, contribTiming: timing, inflation: 5 });
    near(r.futureValue, plain.futureValue, 1e-9);
    near(r.today.futureValue, plain.futureValue / 1.05 ** 10);
    let deposits = 10000;
    for (let k = 1; k <= 120; k++) deposits += 100 / 1.05 ** ((timing === 'end' ? k : k - 1) / 12);
    near(r.today.totalDeposits, deposits);
    near(r.today.totalInterest, r.today.futureValue - deposits);
  }
});

test('today: money that grows as fast as prices has no real growth; slower growth is a loss', () => {
  const same = { ...save, rate: 6, compoundFreq: 'yearly', contribution: 0, inflation: 6 };
  near(C.compound(same).today.futureValue, 10000);
  near(C.compound(same).today.totalInterest, 0);
  assert.ok(C.compound({ ...same, rate: 3 }).today.totalInterest < 0);
});

test('today: rows add up, with withdrawals, lump sums and part years', () => {
  const r = C.compound({ ...save, months: 7, contribution: -50, inflation: 4, lumps: [{ year: 0, amount: 500 }, { year: 2.5, amount: 3000 }, { year: 6, amount: -1000 }] });
  for (const rows of [r.months, r.years]) {
    let bal = 10000;
    for (const x of rows) {
      bal += x.today.deposits - x.today.withdrawals + x.today.interest;
      near(x.today.balance, bal, 1e-6);
      near(x.today.balance, x.balance / 1.04 ** x.t, 1e-6);
      near(x.today.cumNet + x.today.cumInterest, x.today.balance, 1e-6);
    }
    near(bal, r.today.futureValue, 1e-6);
  }
  near(r.today.totalInterest, r.years.reduce((t, x) => t + x.today.interest, 0), 1e-6);
});

test('today: a goal ends at the amount entered, in today’s money', () => {
  const r = C.goal({ target: 1000000, from: '2026-12-26', date: '2036-12-26', initial: 100000, rate: 10, inflation: 5 });
  near(r.plan.today.futureValue, 1000000);
  for (const x of r.plan.years) near(x.today.balance, x.real);
});

test('today: simple interest', () => {
  const r = C.simple({ principal: 10000, rate: 5, years: 10, inflation: 5 });
  near(r.today.maturity, 15000 / 1.05 ** 10);
  assert.ok(r.today.interest < 0);
  near(r.years.reduce((t, x) => t + x.today.interest, 0), r.today.interest);
});

test('today: repaying a loan at the inflation rate costs what was borrowed', () => {
  const rate = 12 * (1.06 ** (1 / 12) - 1) * 100; // 6% a year, as a monthly rate
  const p = { amount: 100000, rate, years: 10, months: 0, freq: 'monthly' };
  const sc = C.loanSchedule(p), t = C.scheduleToday(sc, p, 6);
  near(t.totalPaid, 100000);
  near(t.years.at(-1).cumInterest, t.totalInterest);
  near(t.years[4].balance, sc.years[4].balance / 1.06 ** 5);
  assert.equal(t.fees, 0);
  const f = { ...p, feeUpfront: 100, feeMonthly: 1, feeAnnual: 10 };
  const u = C.scheduleToday(C.loanSchedule(f), f, 6);
  assert.ok(u.fees > 100 && u.fees < 100 + 120 + 100);
  near(u.totalCost, u.totalPaid + u.fees);
  near(C.scheduleToday(C.loanSchedule(f), f, 0).fees, 320);
});

test('today: my loans convert future payments only', () => {
  const pf = C.portfolio({ basis: 'act365', loans: [
    { amount: '100000', rate: '10', months: '60', start: '2024-06-15', mode: 'emi', lumps: [{ date: '2027-03-10', amount: '5000' }] },
    { amount: '20000', rate: '7', months: '24', start: '2026-10-01', mode: 'io' }] });
  const today = C.dayNum('2026-12-26');
  for (const key of ['selected', 'io', 'emi']) {
    const side = pf[key], v = C.sideToday(side, 5, today);
    side.rows.forEach((r, i) => {
      const k = r.due <= today ? 1 : 1.05 ** -((r.due - today) / 365.25);
      near(v.rows[i].payment, r.payment * k, 1e-6); near(v.rows[i].balance, r.balance * k, 1e-6);
      near(v.rows[i].payment, v.rows[i].interest - v.rows[i].added + v.rows[i].principal, 1e-6);
    });
    near(v.totalInterest, pf.loans.reduce((t, l) => t + C.interestToday(l[key], 5, today), 0), 1e-6);
    assert.ok(v.totalPaid < side.totalPaid);
    near(C.sideToday(side, 0, today).totalPaid, side.totalPaid, 1e-6);
  }
});
