// Floating-rate what-if (rate shock). Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const D = C.dayNum;
const L1 = { amount: 800000, rate: 8.45, months: 149, start: '2026-11-14', mode: 'emi' };
const L2 = { amount: 1400000, rate: 8.55, months: 149, start: '2026-12-11', mode: 'emi' };
const FROM = '2027-01-01';

/* ------------------------------ shiftRates ------------------------------ */

test('shiftRates: a loan already running gets a new rate from the date, at the rate then in force + delta', () => {
  const out = C.shiftRates(L1, 1, FROM);
  assert.equal(out.rate, 8.45); // the start rate is untouched
  assert.deepEqual(out.rateChanges, [{ date: FROM, rate: 9.45 }]);
});

test('shiftRates: earlier changes stay, later ones move by the same amount, one on the day is moved not duplicated', () => {
  const loan = { ...L1, rateChanges: [{ date: '2026-12-20', rate: 8.95 }, { date: '2027-06-01', rate: 8.2 }] };
  const out = C.shiftRates(loan, 1, FROM);
  assert.deepEqual(out.rateChanges, [
    { date: '2026-12-20', rate: 8.95 },
    { date: '2027-06-01', rate: 9.2 },
    { date: FROM, rate: 9.95 }, // 8.95 was in force on 1 Jan
  ]);
  const onDay = C.shiftRates(loan, 0.5, '2027-06-01');
  assert.deepEqual(onDay.rateChanges, [{ date: '2026-12-20', rate: 8.95 }, { date: '2027-06-01', rate: 8.7 }]);
  assert.deepEqual(loan.rateChanges[1], { date: '2027-06-01', rate: 8.2 }); // input not changed
});

test('shiftRates: a loan starting on or after the date has its own rate moved', () => {
  const out = C.shiftRates({ ...L2, rateChanges: [{ date: '2028-01-01', rate: 8 }] }, 0.5, '2026-12-01');
  assert.equal(out.rate, 9.05);
  assert.deepEqual(out.rateChanges, [{ date: '2028-01-01', rate: 8.5 }]);
  assert.equal(C.shiftRates(L2, 0.5, L2.start).rate, 9.05); // same day counts as "on or after"
});

test('shiftRates: rates never go below 0, zero delta changes nothing, rateMode can be replaced', () => {
  assert.deepEqual(C.shiftRates(L1, -20, FROM).rateChanges, [{ date: FROM, rate: 0 }]);
  const same = C.shiftRates(L1, 0, FROM);
  assert.equal(same.rate, 8.45);
  assert.deepEqual(same.rateChanges, []);
  assert.equal(C.shiftRates(L1, 1, FROM, 'tenure').rateMode, 'tenure');
  assert.equal(C.shiftRates(L1, 0, FROM, 'emi').rateMode, 'emi');
});

test('shiftRates: no floating-point noise in the new rate', () => {
  assert.equal(C.shiftRates(L1, 0.1, FROM).rateChanges[0].rate, 8.55);
  assert.equal(C.shiftRates({ ...L1, rate: 7.1 }, 0.2, FROM).rateChanges[0].rate, 7.3);
});

/* ------------------------------ rateShock ------------------------------ */

test('no shift: nothing is affected and every difference is zero', () => {
  const r = C.rateShock({ loans: [L1, L2] }, 0, FROM);
  assert.equal(r.affected, 0);
  for (const mode of ['emi', 'tenure']) {
    assert.equal(r[mode].extraInterest, 0);
    assert.equal(r[mode].payChange, 0);
    assert.equal(r[mode].endDue, r[mode].baseEndDue);
  }
});

test('EMI way: new EMI = standard formula on the balance left, over the instalments left; end date stays', () => {
  const r = C.rateShock({ loans: [L1] }, 1, FROM);
  const l = r.loans[0];
  assert.equal(l.affected, true);
  assert.equal(l.rateFrom, 8.45);
  assert.equal(l.rateTo, 9.45);
  const base = l.emi.base;
  // Instalments: k=0 is the broken period (due 1 Dec), k=1 is the first EMI (due 1 Jan) … k=149 the last.
  const balAfterJan = base.periods[1].balance;
  const expected = Math.round(C.pmt(balAfterJan, 9.45 / 1200, 148) * 100) / 100;
  assert.equal(C.isoDay(l.emi.pay.due), '2027-02-01');
  near(l.emi.pay.before, 8686.78);
  near(l.emi.pay.after, expected);
  assert.equal(l.emi.endDue, base.endDue);
  assert.equal(l.emi.monthsLonger, 0);
  assert.ok(l.emi.extraInterest > 0);
  near(l.emi.shocked.totalPrincipal, 800000);
  assert.equal(l.emi.shocked.periods.at(-1).balance, 0);
});

test('term way: EMI stays, the loan runs longer by what NPER says', () => {
  const l = C.rateShock({ loans: [L1] }, 1, FROM).loans[0];
  const t = l.tenure;
  near(t.pay.before, 8686.78);
  near(t.pay.after, 8686.78);
  const left = C.nper(t.base.periods[1].balance, 9.45 / 1200, 8686.78);
  assert.equal(t.shocked.periods.length, 2 + Math.ceil(left)); // 2 payments before + the rest
  assert.equal(t.monthsLonger, t.shocked.periods.length - t.base.periods.length);
  assert.ok(t.monthsLonger > 0);
  assert.equal(C.monthsBetween(t.baseEndDue, t.endDue), t.monthsLonger);
  near(t.shocked.totalPrincipal, 800000);
  assert.equal(t.emiTooLow, false);
  // Paying the same EMI for longer costs more interest than raising the EMI.
  assert.ok(t.extraInterest > l.emi.extraInterest);
});

test('a rate cut lowers the EMI or shortens the loan, and saves interest', () => {
  const l = C.rateShock({ loans: [L1] }, -1, FROM).loans[0];
  assert.ok(l.emi.pay.after < l.emi.pay.before);
  assert.ok(l.emi.extraInterest < 0);
  assert.ok(l.tenure.monthsLonger < 0);
  assert.ok(l.tenure.extraInterest < l.emi.extraInterest); // keeping the EMI saves even more
});

test('payments before the date are exactly as entered', () => {
  const l = C.rateShock({ loans: [L1] }, 2, '2027-03-01').loans[0];
  for (const way of [l.emi, l.tenure]) {
    for (const p of way.base.periods.filter((pr) => pr.to < D('2027-03-01'))) {
      const s = way.shocked.periods.find((x) => x.due === p.due);
      near(s.interest, p.interest, 1e-9);
      near(s.payment, p.payment, 1e-9);
    }
  }
});

test('a mid-month date splits that month between the old and new rate', () => {
  const l = C.rateShock({ loans: [L1] }, 1, '2027-01-20').loans[0];
  const jan = l.emi.shocked.periods.find((p) => C.isoDay(p.due) === '2027-02-01');
  const bal = jan.open;
  near(jan.interest, (bal * 0.0845 * 19) / 365 + (bal * 0.0945 * 12) / 365);
  assert.deepEqual(jan.segs.map((s) => [s.b - s.a + 1, s.rate]), [[19, 8.45], [12, 9.45]]);
  // The first full month at the new rate is February, paid 1 Mar.
  assert.equal(C.isoDay(l.emi.pay.due), '2027-03-01');
});

test('fixed-rate loans are left alone and add nothing to the totals', () => {
  const r = C.rateShock({ loans: [L1, L2] }, 1, FROM, { floating: [true, false] });
  assert.equal(r.affected, 1);
  const fixed = r.loans[1];
  assert.equal(fixed.affected, false);
  assert.equal(fixed.emi.extraInterest, 0);
  assert.equal(fixed.emi.pay.after, fixed.emi.pay.before);
  assert.equal(fixed.tenure.endDue, fixed.asIs.endDue);
  near(r.emi.extraInterest, r.loans[0].emi.extraInterest, 1e-9);
  near(r.tenure.extraInterest, r.loans[0].tenure.extraInterest, 1e-9);
});

test('totals are the sum of the loans', () => {
  const r = C.rateShock({ loans: [L1, L2] }, 1.5, FROM);
  for (const mode of ['emi', 'tenure']) {
    near(r[mode].extraInterest, r.loans.reduce((s, l) => s + l[mode].extraInterest, 0), 1e-6);
    near(r[mode].payChange, r.loans.reduce((s, l) => s + l[mode].pay.after - l[mode].pay.before, 0), 1e-6);
    assert.equal(r[mode].endDue, Math.max(...r.loans.map((l) => l[mode].endDue)));
  }
});

test('a loan repaid before the date is not affected', () => {
  const short = { amount: 100000, rate: 10, months: 6, start: '2026-01-01', mode: 'emi' };
  const r = C.rateShock({ loans: [short] }, 2, FROM);
  assert.equal(r.affected, 0);
  assert.equal(r.loans[0].rateFrom, null);
  assert.equal(r.loans[0].emi.extraInterest, 0);
  assert.equal(r.loans[0].emi.pay, null); // no payment after the date
});

test('a loan starting after the date runs at the moved rate from day one', () => {
  const l = C.rateShock({ loans: [L2] }, 1, '2026-12-01').loans[0];
  assert.equal(l.rateFrom, 8.55);
  assert.equal(l.rateTo, 9.55);
  const s = l.emi.shocked;
  near(s.periods[0].interest, (1400000 * 0.0955 * 21) / 365); // 11–31 Dec
  near(s.emi, Math.round(C.pmt(1400000, 9.55 / 1200, 149) * 100) / 100);
  assert.equal(C.isoDay(l.emi.pay.due), '2027-02-01'); // first EMI, not the broken period
});

test('a planned rate change after the date keeps its size', () => {
  const loan = { ...L1, rateChanges: [{ date: '2028-01-01', rate: 7.95 }] };
  const l = C.rateShock({ loans: [loan] }, 1, FROM).loans[0];
  assert.deepEqual(l.emi.shocked.rateChanges.map((c) => [C.isoDay(c.d), c.rate]), [['2027-01-01', 9.45], ['2028-01-01', 8.95]]);
});

test('if the old EMI no longer covers the interest, the term way flags it and raises the EMI', () => {
  const l = C.rateShock({ loans: [L1] }, 5, FROM).loans[0];
  assert.equal(l.tenure.emiTooLow, true);
  assert.ok(l.tenure.pay.after > l.tenure.pay.before);
  assert.equal(l.tenure.shocked.periods.at(-1).balance, 0);
  assert.equal(C.rateShock({ loans: [L1] }, 5, FROM).tenure.emiTooLow, true);
});

test('interest-only: the monthly payment is the interest at the new rate; both ways are the same', () => {
  const io = { ...L1, mode: 'io' };
  const l = C.rateShock({ loans: [io] }, 1, FROM).loans[0];
  assert.equal(l.emi, l.tenure);
  assert.equal(C.isoDay(l.emi.pay.due), '2027-02-01'); // January, 31 days
  near(l.emi.pay.before, (800000 * 0.0845 * 31) / 365);
  near(l.emi.pay.after, (800000 * 0.0945 * 31) / 365);
  assert.equal(l.emi.monthsLonger, 0);
});

test('a cut to 0% stops interest from the date', () => {
  const l = C.rateShock({ loans: [L1] }, -50, FROM).loans[0];
  assert.equal(l.rateTo, 0);
  for (const p of l.emi.shocked.periods.filter((pr) => pr.from >= D(FROM))) assert.equal(p.interest, 0);
});

test('day count basis is passed through', () => {
  const a = C.rateShock({ basis: 'act360', loans: [{ ...L1, mode: 'io' }] }, 1, FROM).loans[0];
  near(a.emi.pay.after, (800000 * 0.0945 * 31) / 360);
});

test('loans with errors are reported and skipped', () => {
  const r = C.rateShock({ loans: [L1, { amount: 0, rate: 8, months: 12, start: FROM }] }, 1, FROM);
  assert.ok(r.loans[1].error);
  assert.equal(r.affected, 1);
  near(r.emi.extraInterest, r.loans[0].emi.extraInterest, 1e-9);
});

test('an invalid date changes nothing', () => {
  const r = C.rateShock({ loans: [L1] }, 1, 'not a date');
  assert.equal(r.affected, 0);
  assert.equal(r.emi.extraInterest, 0);
});

test('rateShockCurve gives the same answers as rateShock one shift at a time', () => {
  const p = { loans: [L1, { ...L2, mode: 'io' }] };
  const steps = [-1, 0, 0.5, 2, 5];
  const curve = C.rateShockCurve(p, steps, FROM, { floating: [true, true] });
  steps.forEach((d, i) => {
    const one = C.rateShock(p, d, FROM);
    for (const mode of ['emi', 'tenure']) {
      near(curve[i][mode].extraInterest, one[mode].extraInterest, 1e-9);
      near(curve[i][mode].payChange, one[mode].payChange, 1e-9);
      assert.equal(curve[i][mode].endDue, one[mode].endDue);
      assert.equal(curve[i][mode].emiTooLow, one[mode].emiTooLow);
    }
  });
});
