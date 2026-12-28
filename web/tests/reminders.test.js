const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/js/calc.js');
const R = require('../public/js/reminders.js');

const loan = { name: 'Home loan', amount: '1000000', rate: '10', months: '120', start: '2026-12-01', mode: 'emi' };
const pf = C.portfolio({ basis: 'act365', loans: [loan, { ...loan, name: 'Top-up', amount: '500000', rate: '5', months: '6', mode: 'io' }] });
const now = { day: C.dayNum('2026-12-27'), minute: 600 };
const set = (o) => R.clean({ id: 'abcd1234', ...o });
const iso = (d) => C.isoDay(d);
const day = (due, o) => iso(R.remindDay(C.dayNum(due), set(o)));

test('reminders: the day, counted back from the payment or picked in the month', () => {
  assert.equal(day('2027-01-01', { when: '0' }), '2027-01-01');
  assert.equal(day('2027-01-01', { when: '3' }), '2026-12-29');
  assert.equal(day('2027-01-01', { when: 'day', day: '28' }), '2026-12-28');
  assert.equal(day('2027-01-01', { when: 'day', day: '1' }), '2027-01-01');
  assert.equal(day('2027-03-01', { when: 'day', day: '31' }), '2027-02-28');
  assert.equal(day('2028-03-01', { when: 'day', day: '30' }), '2028-02-29');
});

test('reminders: amounts match the schedule, for all loans or each one', () => {
  const all = R.plan(pf, set({ when: '1' }), now).items;
  assert.equal(all.length, 12);
  all.forEach((it, i) => assert.ok(Math.abs(it.amount - pf.selected.rows[i].payment) < 1e-9));
  assert.equal(all[0].parts.length, 2);
  const each = R.plan(pf, set({ when: '1', each: true }), now).items;
  assert.equal(each.length, 12 + 6);
  assert.equal(new Set(each.map((i) => i.uid)).size, each.length);
  assert.equal(each.find((i) => i.name === 'Top-up').amount, pf.loans[1].selected.periods[0].payment);
  assert.equal(R.plan(pf, set({ span: 'all' }), now).items.length, 120);
});

test('reminders: one whose time has gone is reported, not made', () => {
  const r = R.plan(pf, set({ when: '5', time: '09:00' }), now); // 27 Dec 9:00, and it is 10:00
  assert.deepEqual(r.missed.map((m) => iso(m.due)), ['2027-01-01']);
  assert.equal(iso(r.items[0].due), '2027-02-01');
  assert.equal(R.plan(pf, set({ when: '5', time: '10:01' }), now).missed.length, 0);
});

test('reminders: nothing for a payment break or a loan that has ended', () => {
  const brk = C.portfolio({ loans: [{ ...loan, holdMonths: '3', holdMode: 'add' }] });
  assert.equal(iso(R.plan(brk, set({}), now).items[0].due), '2027-04-01');
  assert.equal(R.plan(pf, set({}), { day: C.dayNum('2040-01-01'), minute: 0 }).items.length, 0);
});

test('reminders: settings from a link are checked', () => {
  const s = R.clean({ when: '99', day: '<b>', time: '25:00', span: 'x', each: 'yes', id: '"><script>' });
  assert.deepEqual({ ...s, id: '' }, { when: '1', day: '28', time: '09:00', span: '12', each: false, id: '' });
  assert.match(s.id, /^[a-z0-9]{8}$/);
  assert.equal(R.plan(pf, { ...s, time: '' }, now).error, 'time');
  assert.equal(R.plan(pf, { ...s, when: 'day', day: '0' }, now).error, 'day');
  assert.equal(R.plan(pf, { ...s, when: 'day', day: '' }, now).error, 'day');
});

test('reminders: a valid calendar file', () => {
  const { items } = R.plan(pf, set({ when: '1', time: '23:50' }), now);
  const text = R.ics(items, {
    title: (i) => `Pay ₹${i.amount.toFixed(2)}; all, loans`, details: () => `Line one\nHome loan \\ ${'₹'.repeat(60)}`, url: 'https://example.com/', at: new Date('2026-12-27T04:30:00Z'),
  });
  assert.ok(text.endsWith('END:VCALENDAR\r\n') && !/[^\r]\n/.test(text));
  for (const l of text.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  const flat = text.replace(/\r\n /g, '');
  assert.equal(flat.match(/BEGIN:VEVENT/g).length, 12);
  assert.equal(flat.match(/BEGIN:VALARM/g).length, 12);
  assert.match(flat, /DTSTART:20261231T235000\r\nDTEND:20270101T000500\r\n/); // no zone; runs past midnight
  assert.match(flat, /DTSTAMP:20261227T043000Z/);
  assert.match(flat, /SUMMARY:Pay ₹[\d.]+\\; all\\, loans/);
  assert.match(flat, /DESCRIPTION:Line one\\nHome loan \\\\ ₹{60}\r\n/);
  assert.match(flat, /UID:abcd1234-20270101@interest-calculator/);
});

test('reminders: notices when an earlier export is out of date', () => {
  const a = R.plan(pf, set({}), now).items, rec = R.record(a, now.day);
  assert.equal(R.changed(a, rec, now), false);
  // Time passing, or a longer span, is not a change to what was added.
  const later = { day: C.dayNum('2027-03-10'), minute: 0 };
  assert.equal(R.changed(R.plan(pf, set({}), later).items, rec, later), false);
  assert.equal(R.changed(R.plan(pf, set({ span: 'all' }), now).items, rec, now), false);
  // A new time, another rate, or a loan removed is.
  assert.equal(R.changed(R.plan(pf, set({ time: '18:00' }), now).items, rec, now), true);
  const dearer = C.portfolio({ loans: [{ ...loan, rate: '11' }] });
  assert.equal(R.changed(R.plan(dearer, set({}), now).items, rec, now), true);
  const s = set({ each: true }), both = R.record(R.plan(pf, s, now).items, now.day);
  assert.equal(R.changed(R.plan(C.portfolio({ loans: [loan] }), s, now).items, both, now), true);
});
