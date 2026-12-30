/* My loans and Strategy. The first test is the example worked out by hand in docs/FEATURES.md. */
'use strict';
const { test, expect } = require('./app.js');

test('My loans: interest by the day, rate changes and a second loan', async ({ app, page }) => {
  await app.open();
  await app.go('portfolio');
  await expect(app.headline).toHaveText('₹22,650.69');
  const loan = (n) => app.panel.locator('[data-loan]').nth(n);

  await loan(1).getByRole('button', { name: 'Remove this loan' }).click();
  await expect(app.headline).toHaveText('₹13,215.07');
  await expect(loan(0).getByRole('button', { name: 'Remove this loan' })).toBeHidden(); // the last one stays

  await app.choose('pf-mode', 'io', loan(0));
  await loan(0).getByLabel('Start date').fill('2026-12-22'); // 10 days of December
  await expect(app.headline).toHaveText('₹2,739.73');

  await loan(0).getByLabel('Start date').fill('2026-12-01');
  await app.choose('pf-mode', 'emi', loan(0));
  await app.unfold('Prepayments', loan(0));
  await loan(0).getByRole('button', { name: '+ Add rate change' }).click();
  await loan(0).getByLabel('From date').fill('2026-12-21');
  await loan(0).getByLabel('New rate').fill('15');
  await expect(loan(0).locator('[data-more-count]')).toHaveText('(1 rate change)');

  await app.panel.getByRole('button', { name: '+ Add another loan' }).click();
  await loan(1).getByLabel('Name').fill('Car');
  await loan(1).getByLabel('Amount').fill('500000');
  await loan(1).getByLabel('Rate').first().fill('5');
  await loan(1).getByLabel('Term').fill('60');
  await loan(1).getByLabel('Start date').fill('2026-12-11');
  await app.choose('pf-mode', 'io', loan(1));
  await expect(app.headline).toHaveText('₹17,571.86');
  await app.choose('pf-mode', 'emi', loan(1));
  await app.section('schedule'); // started mid-month, so its first EMI is a month later
  const rows = app.panel.locator('[data-table] tbody tr');
  await expect(rows.nth(0)).toContainText('₹17,571.86');
  await expect(rows.nth(1)).toContainText('₹25,569.12');

  await page.reload(); // everything typed is still there
  await expect(rows.nth(1)).toContainText('₹25,569.12');
  await expect(loan(1).locator('[data-title]')).toHaveText('Car');
});

test('My loans: a prepayment ends the loan sooner', async ({ app }) => {
  await app.open();
  await app.go('portfolio');
  const loan = app.panel.locator('[data-loan]').first(), saved = app.stat('Interest saved by prepaying');
  await expect(app.stat('Debt-free on')).toHaveText('1 Dec 2036');
  await app.unfold('Prepayments', loan);
  await loan.getByRole('button', { name: '+ Add prepayment' }).click();
  await loan.locator('.lump-row').getByLabel('Date').fill('2027-06-01');
  await loan.locator('.lump-row').getByLabel('Amount').fill('300000');
  await expect(saved).toHaveText(/^₹[\d,]+\.\d\d$/);
  await expect(app.stat('Debt-free on')).not.toHaveText('1 Dec 2036');
  await loan.getByRole('button', { name: 'Remove prepayment' }).click();
  await expect(app.stat('Debt-free on')).toHaveText('1 Dec 2036');
  await expect(saved).toHaveCount(0);
});

test('My loans: each section shows its own part', async ({ app, page }) => {
  await app.open();
  await app.go('portfolio');
  const rows = app.panel.locator('[data-table] tbody tr');

  await app.section('schedule');
  await expect(app.panel.locator('[data-compare]')).toBeHidden();
  await expect(rows.first()).toContainText('1 Jan 2027');
  await expect(rows.first()).toContainText('₹22,650.69');
  await expect(rows).toHaveCount(120);
  await app.choose('view-portfolio', 'days');
  await expect(app.panel.getByLabel('Month to show day by day')).toBeVisible();
  await expect(rows).toHaveCount(31);

  await app.section('tax');
  await app.panel.locator('#pf-tax select').first().selectOption('home');
  await expect(app.panel.locator('#pf-tax')).toContainText('Tax saved on your loans');

  await app.section('rates');
  await expect(app.panel.locator('#pf-shock-out')).toHaveText('up 1.00%');
  await app.panel.locator('#pf-shock-delta').fill('-1');
  await expect(app.panel.locator('#pf-shock-out')).toHaveText('down 1.00%');
  await expect(app.panel.locator('#pf-shock')).toContainText('10% → 9%');

  await app.section('switch');
  await expect(app.panel.locator('#pf-refi')).toContainText('Saves ₹55,000.81');
  await app.panel.locator('#pf-refi-rate').fill('9.9');
  await expect(app.panel.locator('#pf-refi')).not.toContainText('Saves ₹55,000.81');

  await page.reload(); // stays in this section
  await expect(app.panel.locator('#pf-refi')).toBeVisible();
  await expect(app.panel.locator('.views [aria-current]')).toHaveText('Switch lender');
});

test('My loans: reminders go into a calendar file', async ({ app }) => {
  await app.open();
  await app.go('portfolio');
  await app.section('remind');
  await app.panel.locator('.check', { hasText: 'Remind me' }).click();
  const file = await app.download(app.panel.getByRole('button', { name: 'Add 12 reminders to my calendar' }));
  expect(file.name).toBe('loan-payment-reminders.ics');
  const text = file.bytes.toString().replace(/\r\n /g, '');
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(12);
  expect(text).toContain('SUMMARY:Loan payments: ₹22\\,650.69 due 1 Jan 2027');
  await expect(app.panel).toContainText('with payments up to 1 Dec 2027');
});

test('Strategy: the plan can be added to My loans', async ({ app }) => {
  await app.open();
  await app.go('strategy');
  await expect(app.headline).toHaveText('Save ₹4,90,573.47');
  const add = app.panel.locator('#st-apply');
  await expect(add).toHaveText('Add these 17 prepayments to My loans');
  expect(await app.answer(add, false)).toContain('Add 17 prepayments to My loans?');
  await expect(app.page.locator('.lump-row')).toHaveCount(0); // said no: nothing happened
  await app.answer(add);
  await expect(app.toast).toHaveText('Added 17 prepayments to My loans');
  await expect(app.panel.locator('.lump-row[data-plan]')).toHaveCount(17);
  await expect(app.stat('Debt-free on')).toHaveText('1 Feb 2030'); // the date the plan promised
  await app.go('strategy');
  await expect(add).toHaveText('✓ Added to My loans');
});

test('Strategy: things you own, and tax for India and the US', async ({ app }) => {
  await app.open();
  await app.go('strategy');
  const items = app.panel.locator('#st-items > *');
  const before = await items.count();
  await app.panel.locator('#st-add-kind').selectOption({ label: 'Mutual funds / stocks / ETFs' });
  await app.panel.getByRole('button', { name: '+ Add', exact: true }).click();
  await expect(items).toHaveCount(before + 1);
  await items.last().getByRole('button', { name: /remove/i }).click();
  await expect(items).toHaveCount(before);

  await expect(app.panel.locator('#st-taxcard')).toContainText('₹1,95,520.00');
  await app.choose('taxCountry', 'US');
  await expect(app.panel.getByLabel('Filing status')).toBeVisible();
  await app.choose('taxCountry', 'none');
  await expect(app.panel.getByLabel('Filing status')).toBeHidden();
  await expect(app.panel.locator('#st-taxcard')).toBeHidden();
});
