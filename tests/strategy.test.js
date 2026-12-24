// Loans + investments strategy. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
global.Calc = require('../js/calc.js');
const S = require('../js/strategy.js');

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
