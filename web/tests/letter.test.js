const test = require('node:test');
const assert = require('node:assert');
const Letter = require('../public/js/letter.js');

/** A page of text as its words and where they stand. "|" starts the next column, 250 dots further on. */
const page = (...rows) => rows.flatMap((row, i) => row.split('|').flatMap((cell, column) => {
  let x = column * 250;
  return cell.trim().split(/\s+/).filter(Boolean).map((text) => {
    const word = { text, x0: x, x1: x + text.length * 7, y0: i * 20, y1: i * 20 + 12, page: 1 };
    x = word.x1 + 4;
    return word;
  });
}));
/** What was found, as plain values. */
const read = (rows, opts) => Object.fromEntries(Object.entries(Letter.find(page(...rows), opts)).filter(([k, v]) => v != null && k !== 'rupees').map(([k, v]) => [k, v.value ?? v]));

test('letter: a sanction letter with a table', () => {
  assert.deepEqual(read([
    'EXAMPLE BANK LTD', 'Date: 05/04/2025', 'Ref: HL/2025/000123', 'Sub: Sanction of Home Loan',
    'Loan Amount | Rs. 35,00,000', 'Rate of Interest | 8.65% p.a. (floating)', 'Tenure | 240 months', 'EMI | Rs. 30,707',
    'First EMI date | 05/06/2025', 'Processing fee | Rs. 11,800', 'Penal charges | 2% p.a. on overdue amount',
  ]), { amount: 3500000, rate: 8.65, months: 240, emi: 30707, match: true, start: '2025-05-01', name: 'Home loan' });
});

test('letter: the Reserve Bank of India’s key facts statement', () => {
  assert.deepEqual(read([
    'Key Facts Statement', '1 | Loan proposal/ account No. | LN0098765 | Type of Loan | Vehicle Loan',
    '2 | Sanctioned Loan amount (in Rupees) | | 8,50,000', '4 | Loan term (year/months/days) | | 60 months',
    'Type of instalments | Number of EPIs | EPI (₹) | Commencement of repayment, post sanction', 'Monthly | 60 | 17,599 | 10-Jul-2025',
    '6 | Interest rate (%) and type (fixed or floating or hybrid) | | 8.90% Fixed', '9 | Annual Percentage Rate (APR) (%) | | 9.42%', '10 | Penal charges, if any | | 24% p.a.',
  ]), { amount: 850000, rate: 8.9, months: 60, emi: 17599, match: true, start: '2025-06-01', name: 'Car loan' });
});

test('letter: running text, with the numbers before their names and lines that break anywhere', () => {
  assert.deepEqual(read([
    'Ahmedabad, 12th March 2026', 'we are happy to sanction you a Personal Loan of Rs.', '5,00,000/- (Rupees Five Lakh only), repayable in 48 equated monthly',
    'instalments of Rs. 12,683/- each. Interest will be charged at 10.05%', 'p.a. on reducing balance. The first instalment falls due on 5th May 2026. A processing',
    'fee of 1% plus GST is payable. Insurance premium of Rs. 9,440 is optional.', 'Interest at 18% p.a. applies to overdue amounts.',
  ]), { amount: 500000, rate: 10.05, months: 48, emi: 12683, match: true, start: '2026-04-01', name: 'Personal loan' });
});

test('letter: two details on a line, as in a statement of account', () => {
  assert.deepEqual(read([
    'Statement of Account | | Statement date: 31/03/2026', 'Loan Amount : 10,00,000.00 | | Rate of Interest : 9.50 %', 'Tenure : 120 | | EMI Amount : 12,940.00',
    'Date of Disbursement : 15-04-2024 | | Outstanding Principal : 8,64,215.40', 'Balance Tenure : 97 | | Overdue Amount : 0.00',
  ]), { amount: 1000000, rate: 9.5, months: 120, emi: 12940, match: true, start: '2024-04-15' });
});

test('letter: lakhs and years in words, and a benchmark with a spread', () => {
  const got = read([
    'Sanction letter dated 1 Feb 2026', 'Sanctioned limit | Rs. 42.5 Lakhs', 'Interest rate | EBLR 8.25% + spread 0.50% = 8.75% p.a.', 'Repayment period | 20 years',
    'EMI | Rs. 37,557', 'Margin | 20%', 'Foreclosure charges | 4%',
  ]);
  assert.deepEqual(got, { amount: 4250000, rate: 8.75, months: 240, emi: 37557, match: true, start: '2026-02-01' });
  assert.equal(read(['Loan amount | Rs 1.2 crore', 'Tenure | 15 years 6 months']).amount, 12000000);
  assert.equal(read(['Loan amount | Rs 1.2 crore', 'Tenure | 15 years 6 months']).months, 186);
  assert.equal(read(['Tenure | 20 years (240 months)']).months, 240);
});

test('letter: a US loan, with months first in dates', () => {
  assert.deepEqual(read([
    'Date Issued 4/5/2026', 'Loan Amount | $300,000', 'Interest Rate | 6.5%', 'Loan Term | 30 years', 'Monthly Principal & Interest | $1,896.20', 'Mortgage Insurance | $82.35',
  ], { us: true }), { amount: 300000, rate: 6.5, months: 360, emi: 1896.2, match: true, start: '2026-04-05', name: 'Mortgage' });
});

test('letter: in rupees, dates are day first whatever the phone is set to', () => {
  const start = (amount) => { const got = Letter.find(page(`Loan amount | ${amount}`, 'Disbursement date | 05/04/2026'), { us: true }); return [got.rupees, got.start.value]; };
  for (const amount of ['Rs. 500000', '₹500000', 'INR 500000', '5,00,000', '5 lakh']) assert.deepEqual(start(amount), [true, '2026-04-05'], amount);
  assert.deepEqual(start('$500,000'), [false, '2026-05-04']);
});

test('letter: Hindi and Gujarati', () => {
  const hindi = read(['दिनांक: ०५/०४/२०२५', 'लोन राशि | ₹५,००,०००', 'ब्याज दर | १०%', 'अवधि | ६० महीने', 'मासिक किस्त | ₹१०,६२४']);
  assert.deepEqual(hindi, { amount: 500000, rate: 10, months: 60, emi: 10624, match: true, start: '2025-04-05' });
  const gujarati = read(['તારીખ: 05/04/2025', 'લોનની રકમ | ₹૫,૦૦,૦૦૦', 'વ્યાજ દર | ૧૦%', 'મુદત | ૫ વર્ષ', 'માસિક હપ્તો | ₹૧૦,૬૨૪']);
  assert.deepEqual(gujarati, { amount: 500000, rate: 10, months: 60, emi: 10624, match: true, start: '2025-04-05' });
});

test('letter: of several numbers, the ones the EMI proves right', () => {
  const rows = ['Loan amount applied for | Rs. 12,00,000', 'Loan amount | Rs. 10,00,000', 'Rate of interest | 11%', 'Rate of interest after discount | 10%', 'Tenure | 60 months', 'EMI | Rs. 21,247'];
  assert.deepEqual(read(rows), { amount: 1000000, rate: 10, months: 60, emi: 21247, match: true });
});

test('letter: one missing detail follows from the EMI', () => {
  const all = ['Loan amount | Rs. 5,00,000', 'Rate of interest | 10%', 'Tenure | 60 months', 'EMI | Rs. 10,624'], full = { amount: 500000, rate: 10, months: 60, emi: 10624, match: true };
  assert.deepEqual(read(all), full);
  for (const [i, field] of ['amount', 'rate', 'months'].entries()) {
    const got = Letter.find(page(...all.filter((_, k) => k !== i)));
    assert.equal(got[field].value, full[field], field);
    assert.equal(got[field].worked, true, field);
    assert.equal(got.match, true);
  }
});

test('letter: the EMI is known by its amount when its name can’t be read', () => {
  const got = Letter.find(page('Loan amount | Rs. 8,50,000', 'Interest rate | 8.90%', 'Number of EPIs | gp|(¥)', '60 | 17,599'));
  assert.equal(got.emi.value, 17599);
  assert.equal(got.match, true);
});

test('letter: says so when the numbers don’t agree', () => {
  const got = read(['Loan amount | Rs. 5,00,000', 'Rate of interest | 10%', 'Tenure | 60 months', 'EMI | Rs. 15,000']);
  assert.deepEqual(got, { amount: 500000, rate: 10, months: 60, emi: 15000, match: false });
});

test('letter: a ₹ read as a digit is dropped', () => {
  assert.equal(read(['Loan amount | 735,00,000']).amount, 3500000);
  assert.equal(read(['Loan amount | $350,000']).amount, 350000); // hundreds of thousands are written like this
});

test('letter: fees, fines and reference numbers are not taken for the loan', () => {
  assert.deepEqual(read([
    'Loan account no. 00123456789', 'Processing fee on loan amount | Rs. 11,800', 'Penal interest rate | 24% p.a.', 'Interest rate on overdue EMI | 18%',
    'Annual percentage rate (APR) | 9.42%', 'Lock-in period | 12 months', 'EMI bounce charges | Rs. 590',
  ]), {});
});

test('letter: nothing to find', () => {
  assert.deepEqual(read(['Dear customer,', 'thank you for your letter.']), {});
  assert.deepEqual(read([]), {});
});

test('letter: each detail comes with the words it was read from', () => {
  const seen = (...rows) => { const { amount, rate } = Letter.find(page(...rows)); return [amount.seen, rate.seen]; };
  assert.deepEqual(seen('Loan Amount | Rs. 35,00,000', 'Rate of Interest | 8.65% p.a. (floating)'), ['Loan Amount Rs. 35,00,000', 'Rate of Interest 8.65% p.a.']);
  assert.deepEqual(seen('We offer a loan amount of', 'Rs. 35,00,000 with interest at 8.65% p.a.'), ['loan amount of Rs. 35,00,000 with interest', 'interest at 8.65% p.a.']);
});

test('letter: dates', () => {
  const dates = (text, us) => Letter.datesIn(text, us).map((d) => d.value);
  assert.deepEqual(dates('05/04/2025, 5th April 2025, 05-Apr-25, April 5, 2025 and 2025-04-05'), Array(5).fill('2025-04-05'));
  assert.deepEqual(dates('4/5/2025', true), ['2025-04-05']);
  assert.deepEqual(dates('25/04/2025', true), ['2025-04-25']); // can only be the 25th
  assert.deepEqual(dates('31/02/2025 and 99/99/9999'), []);
});
