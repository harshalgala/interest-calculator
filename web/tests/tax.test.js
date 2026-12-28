// Tax estimates (India and US). Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../public/js/tax.js');

const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('India new regime: ₹12 lakh taxable is fully rebated (FY 2025-26 on)', () => {
  near(T.indiaTax({ year: '2025-26', regime: 'new', income: 1275000 }).total, 0); // 12.75L salary − 75k standard deduction
  near(T.indiaTax({ year: '2026-27', regime: 'new', income: 1275000 }).total, 0);
});

test('India new regime: marginal relief just above the rebate limit', () => {
  // Taxable 12.25L: slab tax 63,750 is capped at the 25,000 above the limit, + 4% cess.
  near(T.indiaTax({ year: '2025-26', regime: 'new', income: 1300000 }).total, 26000);
});

test('India new regime slabs by year', () => {
  // 20L salary: FY25-26 taxable 19.25L → 20k + 40k + 60k + 65k = 1,85,000 + cess
  near(T.indiaTax({ year: '2025-26', regime: 'new', income: 2000000 }).total, 192400);
  // FY24-25: taxable 19.25L → 0 + 20k + 30k + 30k + 60k + 4.25L×30% = 2,67,500 + cess
  near(T.indiaTax({ year: '2024-25', regime: 'new', income: 2000000 }).total, 278200);
  // FY23-24: ₹7L taxable after the ₹50k standard deduction is rebated
  near(T.indiaTax({ year: '2023-24', regime: 'new', income: 750000 }).total, 0);
});

test('India old regime: home loan interest capped at ₹2 lakh, 80C at ₹1.5 lakh', () => {
  const r = T.indiaTax({ year: '2025-26', regime: 'old', income: 1500000, homeInterest: 250000, homePrincipal: 100000, other80C: 80000 });
  assert.equal(r.deductions.homeInterest, 200000);
  assert.equal(r.deductions.sec80C, 150000);
  near(r.total, 148200); // taxable 11L → 1,12,500 + 30,000, + cess
});

test('India: the home loan gives no benefit under the new regime', () => {
  const p = { country: 'IN', year: '2026-27', regime: 'new', income: 1800000 };
  assert.equal(T.loanBenefit(p, {}, [{ kind: 'home', interest: 180000, principal: 60000 }]), 0);
  const old = { ...p, regime: 'old' };
  near(T.loanBenefit(old, {}, [{ kind: 'home', interest: 180000, principal: 60000 }]), (180000 + 60000) * 0.312, 5);
});

test('US 2026 and 2027 brackets match the IRS tables', () => {
  near(T.usTax({ year: 2026, status: 'single', income: 100000 }).total, 13170);   // $5,800 + 22% over $50,400 on $83,900
  near(T.usTax({ year: 2027, status: 'mfj', income: 200000 }).total, 25779);       // $11,974 + 22% over $104,050 on $166,800
  near(T.usTax({ year: 2027, status: 'hoh', income: 24925 + 18250 }).total, 1825); // top of the 10% band
});

test('US: mortgage interest only helps when itemising beats the standard deduction', () => {
  const p = { country: 'US', year: '2026', status: 'mfj', income: 150000, salt: 5000, stateRate: 0 };
  assert.equal(T.loanBenefit(p, {}, [{ kind: 'home', interest: 12000, balance: 300000 }]), 0); // 17,000 < 32,200
  assert.ok(T.loanBenefit({ ...p, salt: 15000 }, {}, [{ kind: 'home', interest: 25000, balance: 400000 }]) > 0);
});

test('US: SALT cap phases down above the income threshold, not below $10,000', () => {
  const r = T.usTax({ year: 2026, status: 'mfj', income: 560000, salt: 50000 });
  near(r.saltCap, 40400 - 0.3 * (560000 - 505000));
  assert.equal(T.usTax({ year: 2026, status: 'mfj', income: 900000, salt: 50000 }).saltCap, 10000);
});

test('US: car loan interest deduction only 2025–2028 and phased out', () => {
  assert.equal(T.usTax({ year: 2024, status: 'single', income: 60000, carInterest: 3000, carQualifies: true }).carDed, 0);
  assert.equal(T.usTax({ year: 2026, status: 'single', income: 60000, carInterest: 3000, carQualifies: true }).carDed, 3000);
  assert.equal(T.usTax({ year: 2026, status: 'single', income: 105000, carInterest: 3000, carQualifies: true }).carDed, 2000);
});

test('years: last three, current and two ahead, with projections marked', () => {
  const ind = T.years('IN').map((y) => [y.id, y.status]);
  assert.deepEqual(ind.map((x) => x[0]), ['2023-24', '2024-25', '2025-26', '2026-27', '2027-28', '2028-29']);
  assert.deepEqual(ind.filter((x) => x[1] === 'projected').map((x) => x[0]), ['2027-28', '2028-29']);
  assert.deepEqual(T.years('US').map((y) => y.id), ['2023', '2024', '2025', '2026', '2027', '2028']);
  assert.equal(T.years('US').at(-1).status, 'projected');
  assert.equal(T.yearFor('IN', '2026-12-20'), '2026-27');
  assert.equal(T.yearFor('IN', '2027-02-01'), '2026-27');
  assert.equal(T.yearFor('US', '2026-12-20'), '2026');
});
