'use strict';
const { test, expect } = require('./app.js');

const answer = (page) => page.locator('.ask-answer').first();
async function ask(page, question) {
  await page.locator('#ask-q').fill(question);
  await page.locator('#ask-q').press('Enter');
}

test('a question is answered from the loans on the device, and only the question is sent', async ({ app, page, questions }) => {
  const q = 'What if I pay ₹5,000 extra a month on loan 1?';
  questions.means[q] = { kind: 'extra', monthly: '₹5,000', loan: 'loan 1' };
  await app.open();
  await page.locator('.ask-bar').click();
  await expect(app.panel.getByRole('heading', { name: 'Ask AI' })).toBeVisible();
  await ask(page, q);
  await expect(answer(page).locator('.ask-said')).toHaveText(q);
  await expect(answer(page)).toContainText('₹5,000.00 more every month on Loan 1');
  await expect(answer(page).locator('.dash-big')).toHaveText('₹2,43,885.63');
  await expect(answer(page)).toContainText('This is about the example loans');
  expect(questions.asked).toEqual([{ question: q }]);
  await expect(page.locator('#ask-q')).toHaveValue('');
});

test('the questions to try need no AI and no connection', async ({ app, page, questions }) => {
  questions.down = true;
  await app.open();
  await app.go('ask');
  const tries = page.locator('[data-ask-try] button');
  await expect(tries).toHaveCount(5);
  for (const [i, says] of [[0, 'Interest saved'], [1, 'Debt-free on'], [2, 'Pay this one first'], [3, 'Change in your monthly payment'], [4, 'Extra to pay each month']]) {
    await tries.nth(i).click();
    await expect(answer(page).locator('.stat-label')).toHaveText(says);
  }
  await expect(page.locator('.ask-answer')).toHaveCount(5);
  expect(questions.asked).toEqual([]);
});

test('asked in Hindi or Gujarati, it answers in the same language', async ({ app, page, questions }) => {
  questions.means['मेरे लोन कब पूरे होंगे?'] = { kind: 'status', what: 'free' };
  questions.means['દર 1% વધે તો?'] = { kind: 'rate', rate: '1%', change: 'up' };
  await app.open({ stored: { 'cic.guideLang': 'hi' } });
  await app.go('ask');
  await expect(page.locator('[data-ask-try] button').nth(1)).toHaveText('मेरे लोन कब पूरे होंगे?');
  await ask(page, 'मेरे लोन कब पूरे होंगे?');
  await expect(answer(page).locator('.stat-label')).toHaveText('कर्ज़ से मुक्त');
  await expect(answer(page).locator('.dash-big')).toContainText('2036');
  await ask(page, 'દર 1% વધે તો?');
  await expect(answer(page).locator('.stat-label')).toHaveText('દર મહિનાની ચુકવણીમાં ફેરફાર');
  await expect(answer(page)).toHaveAttribute('lang', 'gu');
});

test('it asks which loan is meant, and adds the payment to that one', async ({ app, page, questions }) => {
  const q = 'I got a bonus of 1 lakh, should I put it in the loan?';
  questions.means[q] = { kind: 'lump', amount: '1 lakh', loan: 'the loan' };
  await app.open();
  await app.go('ask');
  await ask(page, q);
  await expect(answer(page)).toContainText('Which loan do you mean?');
  await answer(page).getByRole('button', { name: 'Loan 2' }).click();
  await expect(answer(page)).toContainText('₹1,00,000.00 once, on 28 Dec 2026, on Loan 2');
  const saves = await answer(page).locator('.dash-big').innerText();
  expect(questions.asked).toHaveLength(1);
  await answer(page).getByRole('button', { name: 'Add it to My loans' }).click();
  await expect(app.toast).toHaveText('Added to My loans');
  await expect(app.panel.locator('[data-loan]').nth(1).locator('.lump-row')).toHaveCount(1);
  await expect(app.stat('Interest saved by prepaying')).toHaveText(saves);
  // The answer is about the loans as they were, so it can't be added twice.
  await app.go('ask');
  await answer(page).getByRole('button', { name: 'Add it to My loans' }).click();
  await expect(app.toast).toHaveText('Your loans have changed since then. Ask again.');
});

test('its numbers go into the right calculator, without what was there before', async ({ app, page, questions }) => {
  const q = 'EMI for 20 lakh at 9% for 15 years';
  questions.means[q] = { kind: 'emi', amount: '20 lakh', rate: '9%', time: '15 years' };
  await app.open({ stored: { 'cic.last.loan': { solveFor: 'repayment', amount: '100000', rate: '10', years: '10', months: '0', freq: 'monthly', extra: '7000' } } });
  await app.go('ask');
  await ask(page, q);
  await expect(answer(page).locator('.dash-big')).toHaveText('₹20,285.33');
  const interest = await answer(page).locator('.dash-list b').first().innerText();
  await answer(page).getByRole('button', { name: 'Use these numbers in EMI calculator' }).click();
  await expect(page.locator('#panel-loan')).toBeVisible();
  await expect(app.headline).toHaveText('₹20,285.33');
  await expect(app.stat('Total interest')).toHaveText(interest);
});

test('it opens the part of the app that answers the question', async ({ app, page, questions }) => {
  questions.means['what if my rate rises half a percent'] = { kind: 'rate', rate: 'half a percent', change: 'up' };
  questions.means['how is daily interest worked out?'] = { kind: 'guide', topic: 'maths' };
  await app.open();
  await app.go('ask');
  await ask(page, 'what if my rate rises half a percent');
  await answer(page).getByRole('button', { name: 'Open Rate changes' }).click();
  await expect(app.panel.locator('.views [data-view="rates"]')).toHaveAttribute('aria-current', 'true');
  await app.go('ask');
  await ask(page, 'how is daily interest worked out?');
  await expect(answer(page).locator('.dash-big')).toHaveText('How it’s worked out');
  await answer(page).getByRole('button', { name: 'Open Guide' }).click();
  await expect(page.locator('#guide .guide-sec').last()).toBeInViewport();
});

test('it says so when it can’t answer, and keeps the question to try again', async ({ app, page, questions }) => {
  for (const error of ['slow', 'used-up', 'busy']) questions.means[error] = { error };
  await app.open();
  await app.go('ask');
  for (const [q, says] of [['slow', 'Wait a minute'], ['used-up', /free AI questions are used up.*5:30 am/], ['busy', 'isn’t answering right now']]) {
    await ask(page, q);
    await expect(answer(page)).toContainText(says);
    await expect(page.locator('#ask-q')).toHaveValue(q);
  }
  // No connection. The browser still says it is online here, as it always does inside the Android app.
  questions.down = true;
  expect(await page.evaluate(() => navigator.onLine)).toBe(true);
  for (const [q, says] of [['when am I done?', 'Check your internet connection'], ['लोन कब खत्म होगा?', 'अपना इंटरनेट देखें'], ['લોન ક્યારે પૂરી થશે?', 'તમારું ઇન્ટરનેટ તપાસીને']]) {
    await ask(page, q);
    await expect(answer(page)).toContainText(says);
    await expect(page.locator('#ask-q')).toHaveValue(q);
  }
  questions.down = false;
  await ask(page, 'Write me a poem <img src=x onerror=alert(1)>');
  await expect(answer(page)).toContainText('I can only answer questions about your loans and savings');
  await expect(answer(page).locator('img')).toHaveCount(0);
});

test.describe('on a site without the questions service', () => {
  test.use({ askUrl: '' });
  test('there is no sign of Ask AI', async ({ app, page }) => {
    await app.open({ stored: { 'cic.tab': 'ask' } });
    await expect(app.panel.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    await expect(page.locator('.ask-bar')).toHaveCount(0);
    await app.openMenu();
    await expect(app.menu.locator('[data-tab="ask"]')).toBeHidden();
    await page.locator('#tourBtn').click();
    const tour = page.locator('dialog.tour');
    await tour.locator('[data-tour="next"]').click(); await tour.locator('[data-tour="next"]').click(); await tour.locator('[data-tour="next"]').click();
    await expect(tour).toContainText('Add your loans');
  });
});
