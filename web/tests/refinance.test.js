// Switching lender (refinance / balance transfer). Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const D = C.dayNum;
const L1 = { amount: 800000, rate: 8.45, months: 149, start: '2026-11-14', mode: 'emi' };
const ON = '2027-01-01';
const r2 = (v) => Math.round(v * 100) / 100;

test('moves what is owed after that day’s payment; new EMI is the standard formula over the instalments left', () => {
  const r = C.refinance(L1, { date: ON, rate: 7.95 });
  const stay = C.dailyLoan(L1);
  near(r.balance, C.balanceAt(stay, D(ON)), 1e-9);
  near(r.balance, stay.periods[1].balance, 1e-9); // after the 1 Jan EMI
  assert.equal(r.monthsLeft, 148);
  assert.equal(r.months, 148);
  near(r.move.pay, r2(C.pmt(r.balance, 7.95 / 1200, 148)));
  near(r.stay.pay, 8686.78);
  assert.equal(r.move.endDue, r.stay.endDue); // same end date by default
  assert.equal(C.isoDay(r.move.res.start), ON);
  near(r.move.res.totalPrincipal, r.balance, 0.01);
  assert.equal(r.move.res.periods.at(-1).balance, 0);
  assert.equal(r.rateNow, 8.45);
});

test('saving = interest from the switch date if you stay − new interest − costs', () => {
  const r = C.refinance(L1, { date: ON, rate: 7.95, feePct: 0.5, foreclosePct: 2, other: 10000 });
  near(r.costs.fee, r.balance * 0.005);
  near(r.costs.foreclose, r.balance * 0.02);
  assert.equal(r.costs.other, 10000);
  near(r.costs.total, r.costs.fee + r.costs.foreclose + 10000);
  const stay = C.dailyLoan(L1);
  const stayAfter = stay.periods.filter((p) => p.due > D(ON)).reduce((t, p) => t + p.interest, 0);
  near(r.stay.interest, stayAfter, 1e-6);
  near(r.saving, stayAfter - r.move.res.totalInterest - r.costs.total, 1e-6);
  near(r.timeline.at(-1).saving, r.saving, 1e-6);
});

test('same rate, same term, no costs: next to nothing either way', () => {
  const r = C.refinance(L1, { date: ON, rate: 8.45 });
  // Only rounding: the EMI is worked out again on today's balance (₹1.18 higher here).
  assert.ok(Math.abs(r.saving) < r.balance * 0.001, `${r.saving}`);
  assert.ok(Math.abs(r.move.pay - r.stay.pay) < 2);
  assert.equal(r.breakEven, null); // no costs to pay back
});

test('break-even: the payment after which the running saving stays at or above zero', () => {
  const r = C.refinance(L1, { date: ON, rate: 7.95, feePct: 0.5 });
  assert.ok(r.saving > 0 && r.breakEven);
  const i = r.timeline.findIndex((t) => t.due === r.breakEven.due);
  assert.ok(r.timeline[i].saving >= 0);
  assert.ok(r.timeline[i - 1].saving < 0);
  assert.ok(r.timeline.slice(i).every((t) => t.saving >= 0));
  assert.equal(r.breakEven.months, C.monthsBetween(D(ON), r.breakEven.due));
  // Higher costs take longer to pay back.
  const dear = C.refinance(L1, { date: ON, rate: 7.95, feePct: 0.5, foreclosePct: 2, other: 10000 });
  assert.ok(dear.breakEven.months > r.breakEven.months);
});

test('costs too high: a loss and no break-even', () => {
  const r = C.refinance(L1, { date: ON, rate: 8.35, feePct: 1, other: 10000 });
  assert.ok(r.saving < 0);
  assert.equal(r.breakEven, null);
});

test('break-even rate: switching at it saves nothing; below saves, above loses', () => {
  const o = { date: ON, rate: 7.95, feePct: 0.5, other: 5000 };
  const r = C.refinance(L1, o);
  assert.ok(r.breakEvenRate > 7.95 && r.breakEvenRate < 8.45);
  near(C.refinance(L1, { ...o, rate: r.breakEvenRate }).saving, 0, 0.01);
  assert.ok(C.refinance(L1, { ...o, rate: r.breakEvenRate - 0.01 }).saving > 0);
  assert.ok(C.refinance(L1, { ...o, rate: r.breakEvenRate + 0.01 }).saving < 0);
  // No rate can pay back costs bigger than all the interest left.
  assert.equal(C.refinance(L1, { date: ON, rate: 7, feePct: 200 }).breakEvenRate, null);
});

test('a date that is not a 1st moves to the next payment date', () => {
  const r = C.refinance(L1, { date: '2027-01-15', rate: 7.95 });
  assert.equal(C.isoDay(r.d0), '2027-02-01');
  assert.equal(r.snapped, true);
  assert.equal(C.refinance(L1, { date: ON, rate: 7.95 }).snapped, false);
});

test('a shorter term: higher EMI, ends sooner, and the same-end-date saving is shown apart', () => {
  const r = C.refinance(L1, { date: ON, rate: 7.95, months: 120 });
  const same = C.refinance(L1, { date: ON, rate: 7.95 });
  assert.ok(r.move.pay > r.stay.pay);
  assert.equal(C.monthsBetween(D(ON), r.move.endDue), 120);
  assert.ok(r.move.endDue < r.stay.endDue);
  assert.ok(r.saving > same.saving);
  near(r.savingSameTerm, same.saving, 1e-6);
});

test('a longer term at the same rate: lower EMI but more interest, so no saving', () => {
  const r = C.refinance(L1, { date: ON, rate: 8.45, months: 180 });
  assert.ok(r.move.pay < r.stay.pay);
  assert.ok(r.saving < 0);
  assert.equal(r.breakEven, null);
});

test('prepayments from the switch date carry over; earlier ones are already in the balance', () => {
  const loan = { ...L1, lumps: [{ date: '2026-12-10', amount: 50000 }, { date: '2028-06-01', amount: 100000 }] };
  const r = C.refinance(loan, { date: ON, rate: 7.95 });
  near(r.balance, C.balanceAt(C.dailyLoan(loan), D(ON)), 1e-9);
  assert.ok(r.balance < C.refinance(L1, { date: ON, rate: 7.95 }).balance - 49000);
  assert.deepEqual(r.move.input.lumps, [{ date: '2028-06-01', amount: 100000 }]);
  near(r.move.res.totalPrepaid, 100000);
});

test('the old loan’s rate changes do not carry over; staying keeps them', () => {
  const rising = { ...L1, rateChanges: [{ date: '2028-01-01', rate: 9.5 }] };
  const r = C.refinance(rising, { date: ON, rate: 8.45 });
  assert.deepEqual(r.move.input.rateChanges, []);
  assert.ok(r.saving > 20000, 'staying would pay 9.5% from 2028');
  assert.equal(r.rateNow, 8.45);
  // Switching after a change: the rate now is the changed one.
  assert.equal(C.refinance(rising, { date: '2028-03-01', rate: 8 }).rateNow, 9.5);
});

test('interest-only: the payment is the month’s interest, and the new loan is interest-only too', () => {
  const io = { ...L1, mode: 'io' };
  const r = C.refinance(io, { date: ON, rate: 7.95 });
  near(r.balance, 800000);
  assert.equal(r.move.res.mode, 'io');
  near(r.stay.pay, (800000 * 0.0845 * 31) / 365); // January
  near(r.move.pay, (800000 * 0.0795 * 31) / 365);
  near(r.saving, (800000 * 0.005 * (C.dayNum(C.isoDay(r.stay.endDue)) - D(ON))) / 365, 1);
});

test('errors: invalid date, before the loan starts, already repaid, no rate, bad loan', () => {
  assert.ok(C.refinance(L1, { date: 'x', rate: 8 }).error);
  assert.ok(C.refinance(L1, { date: '2026-10-01', rate: 8 }).error);
  assert.ok(C.refinance({ ...L1, start: '2026-11-01' }, { date: '2026-11-01', rate: 8 }).error, 'switching on the day it starts');
  assert.ok(C.refinance(L1, { date: '2045-01-01', rate: 8 }).error);
  assert.ok(C.refinance(L1, { date: ON, rate: '' }).error);
  assert.ok(C.refinance(L1, { date: ON, rate: -1 }).error);
  assert.ok(C.refinance({ ...L1, amount: 0 }, { date: ON, rate: 8 }).error);
});

test('the loan passed in is not changed, and the day count is used', () => {
  const loan = { ...L1, lumps: [{ date: '2028-06-01', amount: 1000 }], rateChanges: [{ date: '2028-01-01', rate: 9 }] };
  const copy = JSON.parse(JSON.stringify(loan));
  C.refinance(loan, { date: ON, rate: 7.95 });
  assert.deepEqual(loan, copy);
  const a = C.refinance({ ...L1, mode: 'io' }, { date: ON, rate: 7.95, basis: 'act360' });
  near(a.move.pay, (800000 * 0.0795 * 31) / 360);
});
