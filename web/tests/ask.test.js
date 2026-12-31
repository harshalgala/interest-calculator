const test = require('node:test');
const assert = require('node:assert');
const Ask = require('../public/js/ask.js');
const C = require('../public/js/calc.js');
const { GUIDE } = require('../public/js/guide.js');

const TODAY = C.dayNum('2026-12-28');
const loan = (o) => ({ name: '', amount: '1000000', rate: '10', months: '120', start: '2025-01-01', mode: 'emi', prepayMode: 'tenure', lumps: [], rateChanges: [], ...o });
const home = loan({ name: 'Home loan' }), car = loan({ name: 'Car', amount: '500000', rate: '5', months: '60' });
const on = (loans = [home], more = {}) => ({
  lang: 'en', today: TODAY, money: (v) => v.toFixed(2), date: C.isoDay, pct: (r) => `${r}%`, portfolio: { basis: 'act365', loans },
  sip: { low: '5', mid: '10', high: '15' }, goal: { rate: '10' }, retire: { inflation: '5', low: '5', mid: '10', high: '15' }, guide: GUIDE.en.sections.map((s) => s.title), ...more,
});
const ask = (o, ...rest) => Ask.reply(o, on(...rest));
const near = (a, b, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('ask: amounts, in the ways people write them', () => {
  for (const [said, n] of [
    ['5,000', 5000], ['₹ 12,50,000', 1250000], ['30k', 30000], ['1.5 crore', 15000000], ['2lakh', 200000], ['10L', 1000000], ['1 lakh 50 thousand', 150000],
    ['two and a half lakh', 250000], ['half a million', 500000], ['five thousand', 5000], ['paanch hazaar', 5000], ['5 लाख', 500000], ['५,०००', 5000], ['ढाई लाख', 250000],
    ['साढ़े पाँच लाख', 550000], ['૫૦ હજાર', 50000], ['અઢી લાખ', 250000], ['$1,200.50', 1200.5], ['money', null], ['', null], [undefined, null], ['0', null],
  ]) assert.equal(Ask.amount(said), n, said);
});

test('ask: rates, with points and basis points', () => {
  for (const [said, n] of [['8.5%', 8.5], ['0.5 %', 0.5], ['half a percent', 0.5], ['25 basis points', 0.25], ['50 bps', 0.5], ['८.५%', 8.5], ['1 point', 1], ['some', null]]) assert.equal(Ask.rate(said), n, said);
});

test('ask: times, as a length or a date', () => {
  for (const [said, months, day] of [
    ['15 years', 180, '2041-12-28'], ['2 years 6 months', 30, '2029-06-28'], ['two and a half years', 30, '2029-06-28'], ['18 महीने', 18, '2028-06-28'], ['2 साल', 24, '2028-12-28'], ['૧૦ વર્ષ', 120, '2036-12-28'],
    ['next year', 12, '2027-12-28'], ['March 2031', 51, '2031-03-01'], ['मार्च 2031', 51, '2031-03-01'], ['by 2030', 48, '2030-12-01'], ['in March', 3, '2027-03-01'], ['December', 12, '2027-12-01'],
  ]) assert.deepEqual(Ask.time(said, TODAY), { months, day: C.dayNum(day) }, said);
  for (const said of ['soon', '5', '', undefined]) assert.equal(Ask.time(said, TODAY), null, said);
});

test('ask: which loan is meant', () => {
  const names = ['Home loan', 'Car', 'SBI personal'];
  for (const [said, i] of [['home loan', 0], ['my house', 0], ['घर का लोन', 0], ['કાર લોન', 1], ['sbi loan', 2], ['my loans', null], ['the gold loan', -1]]) assert.equal(Ask.whichLoan(said, names), i, said);
  assert.equal(Ask.whichLoan('loan 2', ['Loan 1', 'Loan 2']), 1);
  assert.equal(Ask.whichLoan('home loan', ['Home loan SBI', 'Home loan HDFC']), -1, 'two that fit');
});

/** The same loan worked out here a second way, a month at a time, with something extra paid on each 1st from `from`. */
function monthly({ amount, rate, months, start }, extra, from) {
  let balance = +amount, interest = 0, due = C.dayNum(start);
  const i = rate / 1200, emi = Math.round((amount * i * 100) / (1 - (1 + i) ** -months)) / 100;
  for (let k = 0; balance > 1e-6; k++) {
    if (due >= from) balance = Math.max(0, balance - extra);
    const next = C.nextFirst(due), charged = (balance * rate * (next - due)) / 36500;
    if (balance === 0) break;
    balance = k === months - 1 ? 0 : Math.max(0, balance + charged - emi);
    interest += charged; due = next;
  }
  return { interest, end: due };
}

test('ask: paying more each month', () => {
  const was = monthly(home, 0, Infinity), is = monthly(home, 5000, C.dayNum('2027-01-01'));
  const got = ask({ kind: 'extra', monthly: '5,000', loan: 'home loan' });
  near(+got.big, was.interest - is.interest);
  assert.equal(got.sub, `Debt-free on ${C.isoDay(is.end)}, 2 years 11 months sooner`);
  assert.equal(got.heard, '5000.00 more every month on Home loan');
  assert.match(got.notes[0], /2027-01-01/);
});

test('ask: with several loans, the extra goes to the highest rate and then to the next', () => {
  const after = Ask.payMore([car, home], 'act365', 20000, C.dayNum('2027-01-01')).map((l) => ({ ...l, res: C.dailyLoan(l) }));
  const homeEnds = after[1].res.endDue;
  assert.equal(after[1].lumps[0].date, '2027-01-01');
  assert.equal(after[0].lumps[0]?.date, C.isoDay(homeEnds), 'the car loan gets it once the home loan is finished');
  assert.equal(home.lumps.length, 0, 'the person’s own loans are not touched');
  const got = ask({ kind: 'extra', monthly: '20000' }, [car, home]);
  assert.match(got.heard, /the highest rate first/);
});

test('ask: one extra payment, and adding it to My loans', () => {
  const got = ask({ kind: 'lump', amount: '1 lakh', time: 'in March', loan: 'car' }, [home, car]);
  const res = (l) => C.dailyLoan(l).totalInterest;
  near(+got.big, res(car) - res({ ...car, lumps: [{ date: '2027-03-01', amount: '100000' }] }));
  assert.deepEqual(got.actions[0].lump, { loan: 1, date: '2027-03-01', amount: '100000' });
  const lower = ask({ kind: 'lump', amount: '1 lakh' }, [{ ...home, prepayMode: 'emi' }]);
  assert.match(lower.sub, /end date stays/);
  assert.match(lower.notes[0], /lower the EMI/);
});

test('ask: what it takes to finish by a date', () => {
  const day = C.dayNum('2030-03-01'), got = ask({ kind: 'finish', time: 'March 2030' });
  const ends = (x) => monthly(home, x, C.dayNum('2027-01-01')).end;
  assert.ok(ends(+got.big) <= day, 'enough');
  assert.ok(ends(+got.big - 5) > day, 'and no more than needed');
  assert.equal(ask({ kind: 'finish', time: '20 years' }).big, '0.00', 'already sooner');
  assert.match(ask({ kind: 'finish' }).say, /Over what time/);
  const both = ask({ kind: 'finish', time: '2 years' }, [home, car]);
  const after = Ask.payMore([home, car], 'act365', +both.big, C.dayNum('2027-01-01')).map((l) => Ask.endOf(C.dailyLoan(l)));
  assert.ok(Math.max(...after) <= C.dayNum('2028-12-28'));
});

test('ask: rates going up, down, or to a new rate', () => {
  const shock = C.rateShock({ basis: 'act365', loans: [home] }, 0.5, '2026-12-28');
  const up = ask({ kind: 'rate', rate: '0.5%', change: 'up' });
  assert.equal(up.big, `+${shock.emi.payChange.toFixed(2)}`);
  assert.match(up.facts[0][1], /longer/);
  assert.match(ask({ kind: 'rate', rate: '0.5%', change: 'down' }).big, /^−/);
  assert.equal(ask({ kind: 'rate', rate: '10.5%', change: 'to' }).big, up.big, 'from 10%, “to 10.5%” is the same as up by 0.5');
  assert.match(ask({ kind: 'rate', rate: '9%', change: 'to' }, [home, car]).say, /Which loan/);
  assert.match(ask({ kind: 'rate', rate: '1%' }, [home], { floating: [false] }).sub, /doesn’t change/);
});

test('ask: moving a loan to another bank', () => {
  const x = C.refinance(home, { date: '2027-01-01', rate: 8.4 }), got = ask({ kind: 'switch', rate: '8.4%' });
  near(+got.big, x.saving);
  assert.match(got.notes[0], new RegExp(x.saving.toFixed(2)));
  assert.match(ask({ kind: 'switch', rate: '12%' }).label, /costs more/);
});

test('ask: which loan first, and how things stand', () => {
  const first = ask({ kind: 'order' }, [car, home]);
  assert.equal(first.big, 'Home loan');
  assert.deepEqual(first.facts, [['Home loan', '10%'], ['Car', '5%']]);
  const res = C.dailyLoan(home), now = res.periods.find((p) => p.due === C.dayNum('2027-01-01'));
  assert.equal(ask({ kind: 'status', what: 'free' }).big, '2035-01-01');
  assert.equal(ask({ kind: 'status', what: 'next' }).big, now.payment.toFixed(2));
  assert.equal(ask({ kind: 'status', what: 'owed' }).big, now.open.toFixed(2));
  const paid = res.periods.filter((p) => p.due <= C.dayNum('2026-12-01'));
  assert.equal(paid.length, 23);
  const got = ask({ kind: 'status', what: 'interest' });
  near(+got.big, res.totalInterest - paid.reduce((t, p) => t + p.interest, 0));
  near(+ask({ kind: 'status', what: 'paid' }).big, 23 * res.emi);
  assert.equal(ask({ kind: 'status', what: 'owed', loan: 'car' }, [home, car]).heard, 'Car');
});

test('ask: new loans, goals, investments and retirement', () => {
  const emi = ask({ kind: 'emi', amount: '20 lakh', rate: '9%', time: '15 years' });
  assert.equal(emi.big, '20285.33');
  assert.deepEqual(emi.actions[0], { label: 'Use these numbers in EMI calculator', type: 'loan', inputs: { solveFor: 'repayment', amount: '2000000', rate: '9', years: '15', months: '0', freq: 'monthly' } });
  near(+ask({ kind: 'borrow', monthly: '20285.33', rate: '9%', time: '15 years' }).big, 2000000, 1);
  const goal = ask({ kind: 'goal', amount: '10 lakh', time: '10 years' });
  near(+goal.big, 1000000 / (((1 + 0.1 / 12) ** 120 - 1) / (0.1 / 12)), 1);
  assert.match(goal.notes[0], /At 10% a year/);
  const grow = ask({ kind: 'grow', monthly: '5000', time: '10 years' });
  assert.deepEqual(grow.facts.map(([k]) => k), ['At 5% a year', 'At 10% a year', 'At 15% a year']);
  near(+grow.big, 1007300, 100); // as in the Guide
  assert.equal(ask({ kind: 'last', amount: '1 crore', monthly: '50,000', rate: '5%' }).big, '17 years'); // as in the Guide
});

test('ask: says what is missing instead of guessing', () => {
  assert.match(ask({ kind: 'extra' }).say, /How much/);
  assert.match(ask({ kind: 'emi', amount: '20 lakh', time: '15 years' }).say, /what rate/);
  assert.match(ask({ kind: 'emi', amount: '20 lakh', rate: '9%' }).say, /what time/);
  assert.match(ask({ kind: 'none' }).say, /loans and savings/);
  assert.match(ask({}).say, /loans and savings/);
  assert.match(ask({ kind: 'status' }, [loan({ amount: '' })]).say, /Add a loan/);
  assert.equal(ask({ kind: 'status' }, [loan({ start: '2015-01-01', months: '12' })]).say, 'All paid');
  const which = ask({ kind: 'lump', amount: '1 lakh' }, [home, car]);
  assert.deepEqual(which.loans, [{ idx: 0, name: 'Home loan' }, { idx: 1, name: 'Car' }]);
  assert.match(ask({ kind: 'lump', amount: '1 lakh' }, [home, car], { pick: 1 }).heard, /Car/);
  assert.match(ask({ kind: 'status' }, [home], { example: true }).notes[0], /example loans/);
});

test('ask: answers in the language of the question, with nothing left out', () => {
  assert.deepEqual(['When?', 'कब?', 'ક્યારે?'].map(Ask.langOf), ['en', 'hi', 'gu']);
  for (const lang of ['hi', 'gu']) assert.deepEqual(Object.keys(Ask.T[lang]).map((k) => [k, typeof Ask.T[lang][k]]), Object.keys(Ask.T.en).map((k) => [k, typeof Ask.T.en[k]]), lang);
  assert.match(ask({ kind: 'status', what: 'free' }, [home], { lang: 'hi' }).label, /कर्ज़/);
  assert.equal(ask({ kind: 'last', amount: '1 કરોડ', monthly: '50 હજાર', rate: '5%' }, [home], { lang: 'gu' }).big, '17 વર્ષ');
});

test('ask: each topic of the service is a section of the Guide', () => {
  for (const g of Object.values(GUIDE)) assert.equal(g.sections.length, Ask.TOPICS.length);
  assert.equal(ask({ kind: 'guide', topic: 'maths' }).big, 'How it’s worked out');
  assert.equal(ask({ kind: 'guide', topic: 'loans' }).big, 'My loans');
  for (const topic of [undefined, 'weather']) assert.match(ask({ kind: 'guide', topic }).say, /only answer questions/, 'no guessing when the topic isn’t known');
});

test('ask: a rate the AI left out is read from the question, if it is clear', () => {
  const goal = { kind: 'goal', amount: '50 lakh', time: '15 years' };
  for (const [question, found, rate] of [
    ['50 lakh in 15 years at 12%?', goal, '12%'],
    ['2 lakh in an FD at 7 percent for 5 years', { kind: 'grow' }, '7 percent'],
    ['૧૨ લાખની લોન ૯.૫% પર', { kind: 'emi' }, '9.5%'],
    ['EMI at 9%', { kind: 'emi', rate: '9%' }, '9%'],
    ['EMI at 9%', { kind: 'emi', rate: 'the rate' }, '9%'],
    ['from 8.5% to 9.2%', { kind: 'rate' }, undefined], // which one?
    ['EMI at 8 or 9%', { kind: 'emi' }, undefined],
    ['50 lakh in 15 years with 6% inflation', goal, undefined],
    ['SIP of 5000, increasing 10% every year', { kind: 'grow' }, undefined],
    ['50 lakh in 15 years', goal, undefined],
    ['I paid 20% already, when am I done?', { kind: 'status' }, undefined], // needs no rate
  ]) assert.equal(Ask.fill(found, question).rate, rate, question);
  assert.match(ask(Ask.fill(goal, '50 lakh in 15 years at 12%?')).notes[0], /12%/);
});

test('ask: so is the length of a new loan', () => {
  for (const [question, found, time] of [
    ['35 lakh home loan, 8.75%, 25 years', { kind: 'emi' }, '25 years'],
    ['12 લાખ, 9.5%, 7 વર્ષ માટે', { kind: 'emi' }, '7 વર્ષ'],
    ['6 लाख, 5 साल और 6 महीने', { kind: 'emi' }, '5 साल और 6 महीने'],
    ['EMI for 240 months', { kind: 'emi', time: 'months' }, '240 months'],
    ['30k a month for 20 yrs', { kind: 'borrow' }, '20 yrs'],
    ['15 or 20 years, which EMI?', { kind: 'emi' }, undefined],
    ['EMI for 15-20 years', { kind: 'emi' }, undefined],
    ['10 years or 15 years?', { kind: 'emi' }, undefined],
    ['EMI for 20 lakh for 9 years', { kind: 'emi', time: '9 years' }, '9 years'],
    ['save 5 lakh, I am 30 years old', { kind: 'goal' }, undefined], // the app asks by when
  ]) assert.equal(Ask.fill(found, question).time, time, question);
  const home = '35 lakh home loan, 8.75%, 25 years';
  assert.equal(ask(Ask.fill({ kind: 'emi', amount: '35 lakh' }, home)).big, ask({ kind: 'emi', amount: '35 lakh', rate: '8.75%', time: '25 years' }).big);
});
