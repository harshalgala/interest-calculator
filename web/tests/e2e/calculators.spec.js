/* Each calculator: type, read the answer. The answers were worked out separately from the app's own code. */
'use strict';
const { test, expect } = require('./app.js');

test('EMI calculator: works out the EMI, the amount, the rate or the term', async ({ app }) => {
  await app.open();
  await app.go('loan');
  await expect(app.headline).toHaveText('₹1,321.51');
  await expect(app.stat('Total interest')).toHaveText('₹58,580.88');
  await expect(app.panel.locator('[data-table] tbody tr')).toHaveCount(11); // the start, then 10 years
  await app.choose('view-loan', 'rows');
  await expect(app.panel.locator('[data-table] tbody tr')).toHaveCount(121);

  const rate = app.panel.locator('#ln-rate');
  await rate.fill('12');
  await expect(app.headline).toHaveText('₹1,434.71');
  await rate.fill('10');
  await app.unfold('Extra repayments');
  await app.panel.getByLabel('Extra repayment each period').fill('500');
  await expect(app.stat('Paid off in')).toHaveText('6 yrs 2 mths');
  await app.panel.getByLabel('Extra repayment each period').fill('0');

  const solve = app.panel.getByLabel('Calculate'), emi = app.panel.locator('#ln-repay');
  await solve.selectOption('amount');
  await expect(app.panel.locator('#ln-amount')).not.toBeEditable(); // it is the answer now
  await emi.fill('1000');
  await expect(app.headline).toHaveText('₹75,671.16');
  await solve.selectOption('rate'); // the amount just worked out is kept, so put the first one back
  await expect(app.panel.locator('#ln-amount')).toHaveValue('75671.16');
  await app.panel.locator('#ln-amount').fill('100000');
  await expect(app.headline).toHaveText(/^3\.7\d*%/);
  await emi.fill('1321.51');
  await expect(app.headline).toHaveText(/^10(\.00)?%/);
  await solve.selectOption('term');
  await emi.fill('2000');
  await expect(app.headline).toHaveText('5 yrs 5 mths');
  await emi.fill('800'); // less than the interest: it would never end
  await expect(app.panel.locator('[data-notice]')).toBeVisible();

  await app.act('reset').click();
  await expect(app.headline).toHaveText('₹1,321.51');
});

test('Savings: growth, a lump sum, and today’s money', async ({ app, page }) => {
  await app.open();
  await app.go('compound');
  await expect(app.headline).toHaveText('₹31,998.32');
  await app.panel.getByRole('button', { name: '+ Add lump sum' }).click();
  await app.panel.getByLabel('After year (e.g. 2.5)').fill('5');
  await app.panel.getByLabel('Amount (− to withdraw)').fill('5000');
  await expect(app.headline).toHaveText('₹38,415.12');
  await app.panel.getByRole('button', { name: 'Remove' }).click();
  await expect(app.headline).toHaveText('₹31,998.32');

  await app.panel.getByLabel('Show in today’s money').check();
  await expect(app.headline).toHaveText('₹19,644.19');
  await page.reload(); // kept, along with the numbers
  await expect(app.headline).toHaveText('₹19,644.19');
  await app.panel.getByLabel('Inflation').fill('0');
  await expect(app.headline).toHaveText('₹31,998.32');
});

test('SIP returns: three returns side by side', async ({ app }) => {
  await app.open();
  await app.go('sip');
  await expect(app.headline).toHaveText('₹10,07,288.00');
  await expect(app.panel).toContainText('from ₹7,74,960.28 to ₹13,15,090.93');
  await app.panel.locator('#sip-monthly').fill('10000');
  await expect(app.headline).toHaveText('₹20,14,575.99');
});

test('Goal planner: what to save each month', async ({ app }) => {
  await app.open();
  await app.go('goal');
  await expect(app.headline).toHaveText('₹6,630.33');
  await expect(app.stat('Goal after inflation')).toHaveText('₹16,28,894.63');
  await app.panel.getByLabel('Reach it by').fill('2020-01-01');
  await expect(app.headline).toHaveText('—');
  await app.panel.getByLabel('Reach it by').fill('2036-12-28');
  await expect(app.headline).toHaveText('₹6,630.33');
});

test('Retirement: how long it lasts, and what is needed', async ({ app }) => {
  await app.open();
  await app.go('retire');
  await expect(app.headline).toHaveText('33 yrs 7 mths');
  await app.choose('shock', '20');
  await expect(app.headline).toHaveText('18 yrs 9 mths');
  await app.choose('shock', '0');
  await app.panel.getByLabel('What do you want to know?').selectOption('need');
  await expect(app.panel.getByLabel('Stop working in')).toBeVisible();
  await expect(app.panel.getByLabel('What you have now')).toBeHidden();
  await expect(app.headline).toHaveText(/^₹[\d,]+\.\d\d$/);
});

test('Simple interest: years, months and days', async ({ app }) => {
  await app.open();
  await app.go('simple');
  await expect(app.headline).toHaveText('₹12,500.00');
  await app.panel.getByLabel('Days').fill('73'); // a fifth of a year
  await expect(app.headline).toHaveText('₹12,600.00');
});
