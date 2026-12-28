// Step-up EMI and payment break (moratorium). Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const L = { amount: 800000, rate: 8.45, months: 149, start: '2026-11-14', mode: 'emi' };
const r2 = (v) => Math.round(v * 100) / 100;
const emis = (r) => r.periods.filter((p) => p.emi);
// Every rupee borrowed and every rupee of interest is paid once: paid = interest + amount.
const balanced = (r) => near(r.totalPaid + r.totalPrepaid, r.totalInterest + r.amount, 0.01);

test('without the new options nothing changes', () => {
  const plain = C.dailyLoan(L);
  const blank = C.dailyLoan({ ...L, stepPct: '', stepMode: 'term', holdMonths: '', holdMode: 'add' });
  const zero = C.dailyLoan({ ...L, stepPct: 0, holdMonths: 0 });
  for (const r of [blank, zero]) {
    assert.equal(r.periods.length, plain.periods.length);
    near(r.totalInterest, plain.totalInterest, 1e-9);
    assert.equal(r.emi, plain.emi);
    assert.equal(r.totalAdded, 0);
  }
  near(plain.emi, 8686.78);
  assert.ok(plain.periods.every((p) => p.added === 0 && !p.brk));
});

test('step-up, same end date: the first EMI is set so rising EMIs repay the loan on time', () => {
  const r = C.dailyLoan({ ...L, stepPct: 5 });
  const e = emis(r);
  near(r.firstEmi, r2(C.steppedPmt(800000, 8.45 / 1200, 149, 0.05)));
  assert.ok(r.firstEmi < 8686.78, 'starts below the usual EMI');
  assert.equal(r.emi, r.firstEmi);
  // Same EMI for 12 instalments, then 5% more.
  for (let j = 1; j < 12; j++) assert.equal(e[j].emi, e[0].emi);
  near(e[12].emi, r2(e[0].emi * 1.05));
  near(e[24].emi, r2(e[12].emi * 1.05));
  assert.equal(r.emiChanges.length, Math.floor((149 - 1) / 12));
  assert.equal(r.endDue, C.dailyLoan(L).endDue);
  assert.equal(r.periods.at(-1).balance, 0);
  assert.ok(r.totalInterest > C.dailyLoan(L).totalInterest, 'smaller early EMIs mean more interest');
  balanced(r);
});

test('steppedPmt with no step is the ordinary EMI, and a rise lowers the first EMI', () => {
  near(C.steppedPmt(800000, 8.45 / 1200, 149, 0), C.pmt(800000, 8.45 / 1200, 149), 1e-6);
  assert.ok(C.steppedPmt(800000, 8.45 / 1200, 149, 0.1) < C.steppedPmt(800000, 8.45 / 1200, 149, 0.05));
  // At 0% interest the payments simply add up to the loan.
  const first = C.steppedPmt(24000, 0, 24, 0.5);
  near(first * 12 + first * 1.5 * 12, 24000, 1e-6);
});

test('step-up, finish sooner: starts at the usual EMI, rises, and saves interest', () => {
  const plain = C.dailyLoan(L);
  const r = C.dailyLoan({ ...L, stepPct: 5, stepMode: 'sooner' });
  near(r.firstEmi, plain.emi);
  near(emis(r)[12].emi, r2(plain.emi * 1.05));
  assert.ok(r.endDue < plain.endDue);
  assert.ok(r.totalInterest < plain.totalInterest);
  assert.equal(r.periods.at(-1).balance, 0);
  balanced(r);
});

test('a steep step-up whose first EMIs are below the interest: the rest is added to the loan, with a warning', () => {
  const r = C.dailyLoan({ ...L, stepPct: 12 });
  assert.equal(r.warnings.length, 1);
  assert.ok(r.totalAdded > 0);
  const short = r.periods.find((p) => p.added > 0);
  near(short.payment, short.emi, 1e-9); // pays the EMI, not the full interest
  near(short.added, short.interest - short.emi, 1e-9);
  assert.ok(short.balance > short.open);
  assert.equal(r.periods.at(-1).balance, 0);
  assert.equal(r.endDue, C.dailyLoan(L).endDue);
  balanced(r);
});

test('break, pay nothing: interest is added each month, then EMIs run on the bigger balance', () => {
  const r = C.dailyLoan({ ...L, holdMonths: 3 });
  const [p0, p1, p2, p3, p4] = r.periods;
  // The broken period (14–30 Nov) and 3 months of break: nothing paid.
  for (const p of [p0, p1, p2, p3]) { assert.equal(p.payment, 0); near(p.added, p.interest, 1e-9); assert.equal(p.principal, 0); }
  assert.equal(p0.brk, false); // the broken period comes before the break
  assert.ok(p1.brk && p2.brk && p3.brk);
  near(p3.balance, 800000 + p0.interest + p1.interest + p2.interest + p3.interest, 1e-6);
  near(p1.interest, (p0.balance * 0.0845 * 31) / 365); // interest on interest added
  near(p4.emi, r2(C.pmt(p3.balance, 8.45 / 1200, 149)));
  assert.equal(r.emi, p4.emi);
  assert.equal(r.periods.length, 1 + 3 + 149);
  near(r.totalAdded, p0.interest + p1.interest + p2.interest + p3.interest, 1e-6);
  near(r.totalPrincipal, 800000 + r.totalAdded, 0.01);
  balanced(r);
});

test('break, pay interest only: balance stays, EMIs start after the break', () => {
  const r = C.dailyLoan({ ...L, holdMonths: 6, holdMode: 'interest' });
  const brk = r.periods.filter((p) => p.brk);
  assert.equal(brk.length, 6);
  for (const p of brk) { near(p.payment, p.interest, 1e-9); assert.equal(p.balance, 800000); }
  near(r.firstEmi, 8686.78);
  assert.equal(r.periods.length, 1 + 6 + 149);
  assert.equal(r.totalAdded, 0);
  balanced(r);
});

test('a break on an interest-only loan: interest added, then interest-only on the bigger balance', () => {
  const r = C.dailyLoan({ ...L, mode: 'io', holdMonths: 2 });
  assert.ok(r.totalAdded > 0);
  const after = r.periods[3];
  near(after.interest, (after.open * 0.0845 * after.days) / 365);
  near(after.payment, after.interest, 1e-9);
  near(r.periods.at(-1).principal, 800000 + r.totalAdded, 0.01);
  balanced(r);
});

test('a loan starting on the 1st: the break starts right away', () => {
  const r = C.dailyLoan({ ...L, start: '2027-01-01', holdMonths: 2 });
  assert.ok(r.periods[0].brk && r.periods[1].brk && !r.periods[2].brk);
  assert.equal(r.periods.length, 2 + 149);
});

test('step-up with a prepayment that lowers the EMI: the new EMI keeps the step pattern and the end date', () => {
  const base = { ...L, stepPct: 5, prepayMode: 'emi' };
  const r = C.dailyLoan({ ...base, lumps: [{ date: '2028-07-15', amount: 100000 }] });
  const e = emis(r);
  const at = e.findIndex((p) => C.isoDay(p.due) === '2028-08-01');
  const before = e[at - 1], after = e[at];
  assert.ok(after.emi < before.emi);
  const phase = (after.k - e[0].k) % 12;
  near(after.emi, r2(C.steppedPmt(r.periods[after.k - 1].balance - 100000, 8.45 / 1200, r.periods.at(-1).k - after.k + 1, 0.05, phase)));
  // Still rises at the next anniversary, and still ends on time.
  const next = e.find((p) => p.k > after.k && (p.k - e[0].k) % 12 === 0);
  near(next.emi, r2(after.emi * 1.05));
  assert.equal(r.endDue, C.dailyLoan(base).endDue);
  balanced(r);
});

test('step-up with a rate change that resets the EMI: still rises and ends on time', () => {
  const base = { ...L, stepPct: 5 };
  const r = C.dailyLoan({ ...base, rateChanges: [{ date: '2028-03-01', rate: 9.5 }] });
  assert.equal(r.endDue, C.dailyLoan(base).endDue);
  const e = emis(r);
  const j = e.findIndex((p) => C.isoDay(p.due) === '2028-04-01');
  assert.ok(e[j].emi > e[j - 1].emi);
  assert.equal(r.periods.at(-1).balance, 0);
  balanced(r);
});

test('step-up only applies to EMI loans', () => {
  const io = C.dailyLoan({ ...L, mode: 'io', stepPct: 10 });
  const plainIo = C.dailyLoan({ ...L, mode: 'io' });
  near(io.totalInterest, plainIo.totalInterest, 1e-9);
});

test('My loans adds up interest added across loans', () => {
  const pf = C.portfolio({ loans: [{ ...L, holdMonths: 3 }, { ...L, start: '2026-12-11' }] });
  const own = C.dailyLoan({ ...L, holdMonths: 3 }).totalAdded;
  near(pf.selected.totalAdded, own, 1e-6);
  near(pf.selected.rows.reduce((t, r) => t + r.added, 0), own, 1e-6);
  const dec = pf.selected.rows.find((r) => C.isoDay(r.due) === '2027-01-01');
  near(dec.payment, dec.interest - dec.added + dec.principal, 1e-9);
});

test('switching lender: the new loan is a plain one, and staying is compared from its first regular payment', () => {
  const r = C.refinance({ ...L, stepPct: 5, holdMonths: 3 }, { date: '2027-02-01', rate: 7.95 });
  assert.equal(r.move.input.stepPct, 0);
  assert.equal(r.move.input.holdMonths, 0);
  assert.ok(r.stay.pay > 0, 'not the ₹0 of the break');
  assert.equal(r.move.res.totalAdded, 0);
});

test('the rate what-if runs on these loans', () => {
  const loan = { ...L, stepPct: 5, holdMonths: 3 };
  const s = C.rateShock({ loans: [loan] }, 1, '2028-01-01');
  assert.ok(s.emi.extraInterest > 0);
  const l = s.loans[0];
  assert.equal(l.emi.shocked.periods.at(-1).balance, 0);
  assert.equal(l.emi.endDue, l.emi.baseEndDue); // the EMI way keeps the end date
  assert.ok(l.emi.pay.after > l.emi.pay.before);
});
