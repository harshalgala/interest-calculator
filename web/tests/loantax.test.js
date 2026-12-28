// Tax saved on loans, year by year (My loans). Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/js/calc.js');
const T = require('../public/js/tax.js');

const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const loanOf = (name, kind, l) => ({ name, kind, periods: C.dailyLoan(l).periods });
const HOME = { amount: 4000000, rate: 8.5, months: 240, start: '2026-11-14', mode: 'emi' };
const IN_OLD = { country: 'IN', regime: 'old', income: 2500000, salaried: true, other80C: 50000 };

test('India, old regime: each year claims home interest up to ₹2 lakh and the home-loan share of 80C', () => {
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('Home', 'home', HOME)]);
  for (const row of r.rows) {
    near(row.claims.homeInterest, Math.min(200000, row.homeInterest), 0.01);
    near(row.claims.homePrincipal, Math.min(row.homePrincipal, 150000 - 50000), 0.01);
    // The saving is the tax with no loan minus the tax with it, on that year's rules.
    const without = T.indiaTax({ year: row.yearId, regime: 'old', income: 2500000, salaried: true, other80C: 50000 });
    const withL = T.indiaTax({ year: row.yearId, regime: 'old', income: 2500000, salaried: true, other80C: 50000, homeInterest: row.homeInterest, homePrincipal: row.homePrincipal });
    near(row.saved, without.total - withL.total, 0.01);
  }
  assert.ok(r.saved > 0);
  near(r.net, r.interest - r.saved, 1e-6);
});

test('interest is counted in the tax year it is paid (India: April to March) and adds up to the loan’s interest', () => {
  const res = C.dailyLoan(HOME);
  const r = T.loanTaxByYear(IN_OLD, {}, [{ name: 'Home', kind: 'home', periods: res.periods }]);
  near(r.interest, res.totalInterest, 0.01);
  near(r.rows.reduce((t, x) => t + x.principal, 0), res.totalPrincipal, 0.01);
  // Payments due 1 Dec 2026 to 1 Mar 2027 fall in 2026-27; the one due 1 Apr 2027 starts 2027-28.
  const fy = res.periods.filter((p) => p.due < C.dayNum('2027-04-01')).reduce((t, p) => t + p.interest, 0);
  near(r.rows[0].interest, fy, 0.01);
  assert.equal(r.rows[0].label, 'Tax year 2026-27');
  assert.equal(r.rows[0].y, 2026);
});

test('years beyond the rules we have are marked projected; announced years are not', () => {
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('Home', 'home', HOME)]);
  assert.equal(r.rows[0].projected, false); // 2026-27 is announced
  assert.ok(r.rows.find((x) => x.y === 2027).projected); // Budget 2027 not out yet
  assert.ok(r.rows.at(-1).projected);
  assert.equal(r.rows.at(-1).yearId, '2028-29'); // later years repeat the last rules
});

test('India, new regime: a self-occupied home loan saves nothing; the old regime is compared', () => {
  const r = T.loanTaxByYear({ ...IN_OLD, regime: 'new' }, {}, [loanOf('Home', 'home', HOME)]);
  assert.equal(r.regime, 'new');
  assert.equal(r.saved, 0);
  assert.equal(r.alt.regime, 'old');
  assert.ok(r.alt.saved > 0, 'the loan would save tax under the old regime');
  // At ₹25 lakh the new regime's lower slabs still mean less tax in all, loan or not.
  assert.ok(r.taxWith < r.alt.taxWith);
});

test('India, old regime: interest above the ₹2 lakh limit and 80C with no room are reported', () => {
  const r = T.loanTaxByYear({ ...IN_OLD, other80C: 150000 }, {}, [loanOf('Home', 'home', HOME)]);
  assert.ok(r.overCap > 0 && r.overCapYears > 0);
  near(r.overCap, r.rows.reduce((t, x) => t + Math.max(0, x.homeInterest - 200000), 0), 0.01);
  for (const row of r.rows) assert.equal(row.claims.homePrincipal, 0); // other 80C fills the limit
  assert.ok(r.principalUnused > 0);
});

test('two home loans share one ₹2 lakh limit', () => {
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('A', 'home', HOME), loanOf('B', 'home', { ...HOME, amount: 2000000 })]);
  for (const row of r.rows) assert.ok(row.claims.homeInterest <= 200000 + 0.01);
});

test('India: education-loan interest (80E) only for 8 tax years from the first', () => {
  const edu = { amount: 1500000, rate: 10, months: 180, start: '2026-06-01', mode: 'emi' };
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('Study', 'education', edu)]);
  const claimed = r.rows.filter((x) => x.claims.edu > 0);
  assert.equal(claimed.length, 8);
  assert.equal(claimed[0].y, 2026);
  assert.equal(claimed.at(-1).y, 2033);
  for (const x of claimed) near(x.claims.edu, x.eduInterest, 0.01); // no cap
  assert.ok(r.eduLost > 0);
  near(r.eduLost, r.rows.filter((x) => x.y > 2033).reduce((t, x) => t + x.eduInterest, 0), 0.01);
});

test('interest added to the loan in a payment break is not paid, so it is not claimed', () => {
  const res = C.dailyLoan({ ...HOME, holdMonths: 6 });
  const r = T.loanTaxByYear(IN_OLD, {}, [{ name: 'Home', kind: 'home', periods: res.periods }]);
  near(r.interest, res.totalInterest - res.totalAdded, 0.01);
  assert.equal(r.rows[0].homeInterest, 0); // nothing paid in the first months
});

const US_P = { country: 'US', income: 180000, status: 'mfj', stateRate: 5, salt: 15000 };
const MORT = { amount: 500000, rate: 6.5, months: 360, start: '2026-01-01', mode: 'emi' };

test('US: mortgage interest counts only in years itemising beats the standard deduction', () => {
  const r = T.loanTaxByYear(US_P, {}, [loanOf('Mortgage', 'home', MORT)]);
  assert.equal(r.rows[0].label, '2026');
  const first = r.rows[0];
  assert.ok(first.claims.itemizes);
  near(first.claims.mortgage, first.homeInterest, 0.01);
  const without = T.usTax({ year: '2026', status: 'mfj', income: 180000, salt: 15000, stateRate: 5 });
  const withL = T.usTax({ year: '2026', status: 'mfj', income: 180000, salt: 15000, stateRate: 5, mortgageInterest: first.homeInterest, mortgageBalance: 500000 });
  near(first.saved, without.total - withL.total, 0.01);
  // Late in the loan the interest is small: standard deduction wins and nothing is saved.
  const late = r.rows.at(-2);
  assert.equal(late.claims.itemizes, false);
  assert.equal(late.claims.mortgage, 0);
  assert.equal(late.saved, 0);
  assert.ok(r.noItemizeYears > 0);
  assert.equal(r.mortgageCapped, false);
});

test('US: interest on debt above $750,000 is scaled down', () => {
  const r = T.loanTaxByYear(US_P, {}, [loanOf('Mortgage', 'home', { ...MORT, amount: 1000000 })]);
  assert.equal(r.mortgageCapped, true);
  near(r.rows[0].claims.mortgage, r.rows[0].homeInterest * 0.75, 1);
});

test('US: the car-loan deduction ends after 2028', () => {
  const car = { amount: 40000, rate: 7, months: 72, start: '2026-01-01', mode: 'emi' };
  const r = T.loanTaxByYear({ ...US_P, salt: 0, carQualifies: true }, {}, [loanOf('Car', 'car', car)]);
  for (const x of r.rows) {
    if (x.y <= 2028) assert.ok(x.claims.car > 0, `${x.y}`);
    else assert.equal(x.claims.car, 0, `${x.y}`);
  }
  assert.equal(r.carEnded, true);
  const notQualifying = T.loanTaxByYear({ ...US_P, salt: 0 }, {}, [loanOf('Car', 'car', car)]);
  assert.equal(notQualifying.saved, 0);
});

test('US: student-loan interest, up to $2,500 a year', () => {
  const stu = { amount: 60000, rate: 6, months: 120, start: '2026-01-01', mode: 'emi' };
  const r = T.loanTaxByYear({ ...US_P, income: 90000, status: 'single', salt: 0 }, {}, [loanOf('Student', 'education', stu)]);
  for (const x of r.rows) assert.ok(x.claims.student <= 2500 + 0.01);
  near(r.rows[1].claims.student, Math.min(2500, r.rows[1].eduInterest), 0.01);
  assert.ok(r.saved > 0);
});

test('personal and other loans save no tax; no country means no answer', () => {
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('Personal', 'personal', { ...HOME, amount: 500000, months: 60 })]);
  assert.equal(r.saved, 0);
  assert.equal(T.loanTaxByYear({ country: 'none' }, {}, []), null);
  assert.equal(T.loanTaxByYear(null, {}, []), null);
});

test('an FY before 2026 is labelled FY', () => {
  const r = T.loanTaxByYear(IN_OLD, {}, [loanOf('Old', 'home', { ...HOME, start: '2024-05-10', months: 36 })]);
  assert.equal(r.rows[0].label, 'FY 2024-25');
  assert.equal(r.rows[0].yearId, '2024-25');
});
