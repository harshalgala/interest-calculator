// Loans + investments strategy. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
global.Calc = require('../public/js/calc.js');
const S = require('../public/js/strategy.js');

const loans = [
  { name: 'Home', kind: 'home', amount: 800000, rate: 8.45, months: 149, start: '2026-11-14', mode: 'emi', prepayMode: 'tenure' },
  { name: 'Top-up', kind: 'personal', amount: 1400000, rate: 9.5, months: 149, start: '2026-12-11', mode: 'emi', prepayMode: 'tenure' },
];
const base = { loans, today: '2026-12-20', surplus: 20000, reserveMonths: 6, every: 3, altRate: 6.5, marketRate: 12, tax: { ordinary: 0.3, gains: 0.13 } };

test('no spare money and nothing owned: the plan equals as-now', () => {
  const r = S.plan({ ...base, surplus: 0, items: [] });
  assert.equal(r.scen.plan.added.flat().length, 0);
  assert.ok(Math.abs(r.saved) < 0.01);
});

test('spare money prepays the costliest loan first and saves interest', () => {
  const r = S.plan({ ...base, items: [] });
  const first = r.scen.plan.added.map((l) => l[0]?.date);
  assert.ok(first[1] && (!first[0] || first[1] <= first[0]), 'top-up (9.5%) is prepaid first');
  assert.ok(r.saved > 0);
  assert.ok(r.scen.plan.debtFree < r.scen.now.debtFree);
});

test('emergency fund stays in savings; only the excess is used', () => {
  const r = S.plan({ ...base, surplus: 0, items: [{ kind: 'savings', amount: 300000, rate: 3 }] });
  // (Freed-up EMIs are prepaid too, so count only the money that came from savings.)
  const used = r.scen.plan.added.flat().reduce((t, x) => t + (x.parts['savings:0'] || 0), 0);
  assert.ok(Math.abs(used - (300000 - r.reserveTarget)) < 1, `${used} vs ${300000 - r.reserveTarget}`);
});

test('an FD is used when it matures, unless breaking it early is clearly better', () => {
  const r = S.plan({ ...base, surplus: 0, items: [{ kind: 'fd', name: 'FD', amount: 200000, rate: 7, start: '2026-06-01', maturity: '2027-03-01', penalty: 1 }] });
  const a = r.actions.find((x) => x.item && x.item.name === 'FD' && ['item', 'break'].includes(x.type));
  assert.equal(a.type, 'item');
  assert.equal(Calc.isoDay(a.date), '2027-03-01');
  const long = S.plan({ ...base, surplus: 0, items: [{ kind: 'fd', name: 'Long', amount: 200000, rate: 6, start: '2026-06-01', maturity: '2031-06-01', penalty: 1 }] });
  assert.ok(long.actions.some((x) => x.type === 'break'), 'a 6% FD for 4.5 more years vs a 9.5% loan: break it');
});

test('market money is not touched unless allowed; money lent and "not sure" is not counted', () => {
  const r = S.plan({ ...base, surplus: 0, items: [
    { kind: 'market', name: 'Fund', amount: 500000, rate: 12 },
    { kind: 'lent', name: 'Friend', amount: 100000, maturity: '2027-06-01', sure: false },
  ] });
  assert.equal(r.scen.plan.added.flat().length, 0);
  assert.ok(r.actions.some((x) => x.type === 'keepmkt'));
  assert.ok(r.actions.some((x) => x.type === 'unsure'));
});

test('a loan cheaper than the safe savings rate after tax is not prepaid', () => {
  const r = S.plan({ ...base, loanEff: [2, 9.5], items: [] });
  assert.equal(r.scen.plan.added[0].length, 0);
  assert.ok(r.actions.some((x) => x.type === 'cheaploan' && x.loan === 'Home'));
});

test('yearly income repeats; tax benefit lowers the net interest', () => {
  const r = S.plan({ ...base, surplus: 0, items: [{ kind: 'income', name: 'Bonus', amount: 100000, date: '2027-04-15', repeat: 'yearly' }], taxYearStartMonth: 4,
    benefit: (y, flows) => flows.filter((f) => f.kind === 'home').reduce((t, f) => t + Math.min(f.interest, 200000) * 0.3, 0) });
  const bonusLumps = r.scen.plan.added.flat().filter((x) => x.parts['income:0']);
  assert.ok(bonusLumps.length >= 2);
  assert.ok(r.scen.now.taxBenefit > r.scen.plan.taxBenefit, 'less interest means less deduction');
  assert.ok(r.scen.plan.netInterest < r.scen.now.netInterest);
});

/* ------------------------------ Costliest first vs smallest first ------------------------------ */

const closed = (res) => res.periods.at(-1).due;

test('compareOrders: costliest first saves more interest; smallest first closes a loan sooner', () => {
  // Top-up costs 9.5% and is the bigger loan; Home is 8.45% and smaller.
  const c = S.compareOrders({ ...base, items: [] });
  assert.equal(c.same, false);
  assert.equal(c.eligible, 2);
  assert.ok(c.rate.netInterest < c.balance.netInterest, 'avalanche pays less interest');
  assert.equal(c.rate.first.name, 'Top-up');
  assert.equal(c.balance.first.name, 'Home');
  assert.ok(c.balance.first.closes < c.rate.first.closes, 'snowball gets the first loan closed sooner');
  for (const w of [c.rate, c.balance]) {
    assert.ok(w.netInterest < c.now.netInterest, 'either order beats doing nothing');
    assert.ok(w.debtFree <= c.now.debtFree);
    assert.equal(w.debtFree, Math.max(...w.loans.map((l) => l.closes)));
  }
});

test('compareOrders: each way matches plan() run with that order', () => {
  for (const order of ['rate', 'balance']) {
    const c = S.compareOrders({ ...base, order, items: [] });
    const r = S.plan({ ...base, order, items: [] });
    assert.equal(c.mine, order);
    const w = c[order];
    assert.ok(Math.abs(w.interestFrom - r.scen.plan.interestFrom) < 1e-6);
    assert.equal(w.debtFree, r.scen.plan.debtFree);
    assert.deepEqual(w.loans.map((l) => l.closes), r.scen.plan.res.map(closed));
    assert.deepEqual(w.loans.map((l) => l.asNow), r.scen.now.res.map(closed));
    assert.equal(w.prepayments, r.scen.plan.added.flat().length);
  }
  // The other order, worked out with only the plan path, gives the same numbers as a full run.
  const c = S.compareOrders({ ...base, order: 'rate', items: [] });
  const full = S.plan({ ...base, order: 'balance', items: [] });
  assert.ok(Math.abs(c.balance.interestFrom - full.scen.plan.interestFrom) < 1e-6);
  assert.deepEqual(c.balance.loans.map((l) => l.closes), full.scen.plan.res.map(closed));
});

test('compareOrders: reuses a plan already worked out for the chosen order', () => {
  const s = { ...base, order: 'balance', items: [{ kind: 'savings', amount: 300000, rate: 3 }] };
  const known = S.plan(s);
  assert.equal(known.order, 'balance');
  const a = S.compareOrders(s, known), b = S.compareOrders(s);
  assert.deepEqual(a.balance, b.balance);
  assert.deepEqual(a.rate, b.rate);
  // A plan for the other order is not mistaken for this one.
  const wrong = S.compareOrders(s, S.plan({ ...s, order: 'rate' }));
  assert.deepEqual(wrong.balance, b.balance);
});

test('compareOrders: when the smallest loan is also the costliest, both orders are the same', () => {
  const c = S.compareOrders({ ...base, loans: [{ ...loans[0], rate: 11 }, loans[1]], items: [] });
  assert.equal(c.same, true);
  assert.equal(c.rate.first.name, c.balance.first.name);
  assert.ok(Math.abs(c.rate.netInterest - c.balance.netInterest) < 1e-6);
});

test('compareOrders: one loan, or a loan too cheap to prepay, leaves nothing to compare', () => {
  const one = S.compareOrders({ ...base, loans: [loans[1]], items: [] });
  assert.equal(one.eligible, 1);
  assert.equal(one.same, true);
  const cheap = S.compareOrders({ ...base, loanEff: [2, 9.5], items: [] });
  assert.equal(cheap.eligible, 1); // Home at 2% after tax is never prepaid
  assert.equal(cheap.same, true);
});

test('compareOrders: no spare money means no prepayments either way', () => {
  const c = S.compareOrders({ ...base, surplus: 0, items: [] });
  assert.equal(c.rate.prepayments, 0);
  assert.equal(c.balance.prepayments, 0);
  assert.equal(c.same, true);
});

test('compareOrders: tax saved on interest is counted in both ways', () => {
  const benefit = (y, flows) => flows.filter((f) => f.kind === 'home').reduce((t, f) => t + Math.min(f.interest, 200000) * 0.3, 0);
  const c = S.compareOrders({ ...base, items: [], taxYearStartMonth: 4, benefit });
  for (const w of [c.rate, c.balance]) {
    assert.ok(w.taxBenefit > 0);
    assert.ok(Math.abs(w.netInterest - (w.interestFrom - w.taxBenefit)) < 1e-6);
  }
  // Smallest first clears the home loan (the one with the tax break) sooner, so it gets less tax saved.
  assert.ok(c.balance.taxBenefit < c.rate.taxBenefit);
});

test('compareOrders: a loan already repaid today is left out of the comparison', () => {
  const old = { name: 'Old', kind: 'car', amount: 100000, rate: 12, months: 6, start: '2025-01-01', mode: 'emi' };
  const c = S.compareOrders({ ...base, loans: [old, ...loans], items: [] });
  assert.equal(c.rate.loans[0].live, false);
  assert.notEqual(c.rate.first.name, 'Old');
  assert.notEqual(c.balance.first.name, 'Old');
  assert.equal(c.eligible, 2);
});

test('compareOrders: passes errors through', () => {
  assert.ok(S.compareOrders({ ...base, loans: [] }).error);
});

test('loans with a step-up EMI and a payment break plan without errors', () => {
  const r = S.plan({ ...base, loans: [{ ...loans[0], stepPct: 5 }, { ...loans[1], holdMonths: 3 }], items: [] });
  assert.ok(!r.error);
  assert.ok(r.saved > 0);
  for (const res of r.scen.plan.res) assert.equal(res.periods.at(-1).balance, 0);
});
