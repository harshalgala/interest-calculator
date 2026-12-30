const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/js/calc.js');

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const base = { target: 1000000, from: '2026-12-26', date: '2036-12-26', initial: 0, rate: 0, inflation: 0 };

test('goal: with no return or inflation it is the amount left over the months', () => {
  const r = C.goal({ ...base, initial: 100000 });
  assert.equal(r.months, 120);
  near(r.monthly, 900000 / 120);
  near(r.saved, 900000);
  near(r.interest, 0);
});

test('goal: matches the sinking-fund formula, with the goal raised by inflation', () => {
  const r = C.goal({ ...base, rate: 10, inflation: 5 });
  const goal = 1000000 * 1.05 ** 10, i = 0.10 / 12;
  near(r.goalAmount, goal);
  near(r.monthly, (goal * i) / ((1 + i) ** 120 - 1));
  near(r.monthlyNoInflation, (1000000 * i) / ((1 + i) ** 120 - 1));
});

test('goal: the Savings calculator gives the goal back', () => {
  for (const x of [{}, { stepPct: 10 }, { initial: 50000, rate: 7.3, inflation: 6 }, { date: '2029-03-01', stepPct: 5, initial: 1000, rate: -2 }]) {
    const p = { ...base, rate: 8, inflation: 4, ...x };
    const r = C.goal(p);
    const s = C.compound({ initial: p.initial, rate: p.rate, years: 0, months: r.months, compoundFreq: 'monthly', contribution: r.monthly, contribFreq: 'monthly', contribChangeType: 'percent', contribChangeValue: p.stepPct || 0 });
    near(s.futureValue, r.goalAmount);
    near(r.futureValue, r.initial + r.saved + r.interest);
    near(r.plan.years.at(-1).real, p.target);
    near(r.plan.months.at(-1).goal, r.goalAmount);
  }
});

test('goal: a yearly rise starts lower and ends higher', () => {
  const flat = C.goal({ ...base, rate: 10 }), up = C.goal({ ...base, rate: 10, stepPct: 10 });
  assert.ok(up.monthly < flat.monthly && up.monthlyLast > flat.monthly);
  near(up.monthlyLast, up.monthly * 1.1 ** 9);
  near(up.plan.months.at(-1).deposits, up.monthlyLast);
});

test('goal: nothing to save when what is there already grows past it', () => {
  const r = C.goal({ ...base, initial: 900000, rate: 10 });
  assert.equal(r.monthly, 0);
  assert.equal(r.reached, true);
  assert.ok(r.futureValue > r.goalAmount);
});

test('goal: counts whole months only, and handles month ends', () => {
  assert.equal(C.goal({ ...base, date: '2027-01-25' }).error, 'date');
  assert.equal(C.goal({ ...base, date: '2027-01-26' }).months, 1);
  assert.equal(C.goal({ ...base, date: '2027-02-25' }).months, 1);
  assert.equal(C.goal({ ...base, from: '2027-01-31', date: '2027-02-28' }).months, 1);
  assert.equal(C.isoDay(C.addMonths(C.dayNum('2027-01-31'), 1)), '2027-02-28');
  assert.equal(C.isoDay(C.addMonths(C.dayNum('2028-02-29'), 12)), '2029-02-28');
  assert.equal(C.isoDay(C.addMonths(C.dayNum('2026-12-26'), 1)), '2027-01-26');
});

test('goal: says what is missing', () => {
  assert.equal(C.goal({ ...base, target: '' }).error, 'target');
  assert.equal(C.goal({ ...base, target: '-5' }).error, 'target');
  assert.equal(C.goal({ ...base, date: '' }).error, 'date');
  assert.equal(C.goal({ ...base, date: '2020-01-01' }).error, 'date');
  assert.equal(C.goal({ ...base, date: '2526-01-01' }).error, 'far');
  assert.equal(C.goal({ ...base, rate: 1e300 }).error, 'rate');
});

test('accounts accept every calculator in the app', () => {
  const read = (f) => require('node:fs').readFileSync(require('node:path').join(__dirname, f), 'utf8');
  const pages = require('node:fs').readdirSync(require('node:path').join(__dirname, '../public/js/pages'));
  const types = pages.flatMap((f) => [...read(`../public/js/pages/${f}`).matchAll(/data-calc="(\w+)"/g)].map((m) => m[1])).sort();
  const allowed = read('../../supabase/schema.sql').match(/type in \(([^)]+)\)/)[1].match(/\w+/g).sort();
  assert.deepEqual(allowed, types);
});
