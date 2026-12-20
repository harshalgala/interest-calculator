// Daily-interest multi-loan engine. Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const L1 = { amount: 800000, rate: 8.45, months: 149, start: '2026-11-14', mode: 'emi' };
const L2 = { amount: 1400000, rate: 8.55, months: 149, start: '2026-12-11', mode: 'emi' };

test('first payment covers the broken period, start date included', () => {
  const r = C.dailyLoan(L1);
  const [p1, p2, p3, p4] = r.periods;
  assert.equal(C.isoDay(p1.due), '2026-12-01');
  assert.equal(p1.days, 17); // 14–30 Nov
  near(p1.interest, (800000 * 0.0845 * 17) / 365);
  assert.equal(p1.principal, 0); // interest only before the EMIs start
  assert.equal(C.isoDay(p2.due), '2027-01-01');
  assert.equal(p2.days, 31); // all of December
  assert.equal(p3.days, 31); // January
  assert.equal(p4.days, 28); // February 2027
});

test('EMI loan runs the given number of instalments and repays everything', () => {
  const r = C.dailyLoan(L1);
  near(r.emi, 8686.78);
  assert.equal(r.periods.length, 150); // 1 broken period + 149 EMIs
  assert.equal(C.isoDay(r.endDue), '2039-05-01');
  near(r.totalPrincipal, 800000);
  assert.equal(r.periods.at(-1).balance, 0);
  for (const p of r.periods.slice(1, -1)) near(p.payment, r.emi);
});

test('interest-only pays interest monthly and the principal at the end', () => {
  const r = C.dailyLoan({ ...L1, mode: 'io' });
  assert.equal(r.periods.length, 150);
  for (const p of r.periods.slice(0, -1)) assert.equal(p.principal, 0);
  near(r.periods.at(-1).principal, 800000);
  near(r.periods[1].interest, (800000 * 0.0845 * 31) / 365);
});

test('leap-year February has 29 days', () => {
  const r = C.dailyLoan({ amount: 100000, rate: 10, months: 24, start: '2028-01-01', mode: 'io' });
  const feb = r.periods.find((p) => C.isoDay(p.due) === '2028-03-01');
  assert.equal(feb.days, 29);
  const r366 = C.dailyLoan({ amount: 100000, rate: 10, months: 24, start: '2028-01-01', mode: 'io' }, { basis: 'actact' });
  near(r366.periods[0].interest, (100000 * 0.1 * 31) / 366);
});

test('portfolio sums loans on each 1st (31 days of loan 1 + 21 days of loan 2 on 1 Jan)', () => {
  const pf = C.portfolio({ loans: [L1, L2] });
  const jan = pf.selected.rows.find((r) => C.isoDay(r.due) === '2027-01-01');
  near(jan.interest, (800000 * 0.0845 * 31) / 365 + (1400000 * 0.0855 * 21) / 365);
  assert.equal(jan.per[0].days, 31);
  assert.equal(jan.per[1].days, 21); // 11–31 Dec, start date included
  const dec = C.portfolioDays(pf, '2026-12');
  assert.equal(dec.length, 31);
  near(dec.at(-1).cumInterest, jan.interest);
  assert.equal(dec[9].per[1], null); // 10 Dec: loan 2 not started
  assert.ok(dec[10].per[1].interest > 0); // 11 Dec: charged
});

test('lump-sum prepayment cuts principal from that day', () => {
  const base = C.dailyLoan(L1);
  const keep = C.dailyLoan({ ...L1, lumps: [{ date: '2027-06-15', amount: 100000 }] });
  assert.ok(keep.periods.length < base.periods.length); // keep EMI → finishes sooner
  assert.ok(keep.totalInterest < base.totalInterest);
  const jul = keep.periods.find((p) => C.isoDay(p.due) === '2027-07-01');
  assert.equal(jul.prepaid, 100000);
  assert.equal(jul.segs.length, 2); // 1–14 Jun at the old balance, 15–30 Jun at the new one
  const lower = C.dailyLoan({ ...L1, prepayMode: 'emi', lumps: [{ date: '2027-06-15', amount: 100000 }] });
  assert.equal(lower.periods.length, base.periods.length); // keep end date → lower EMI
  assert.ok(lower.lastEmi < lower.firstEmi);
  near(lower.totalPrincipal + lower.totalPrepaid, 800000);
});

test('bad input is reported, not thrown', () => {
  assert.ok(C.dailyLoan({ ...L1, start: '2026-02-30' }).error);
  assert.ok(C.dailyLoan({ ...L1, amount: 0 }).error);
  const pf = C.portfolio({ loans: [L1, { ...L2, months: 0 }] });
  assert.equal(pf.errors.length, 1);
  assert.equal(pf.selected.rows[0].per.length, 1);
});
