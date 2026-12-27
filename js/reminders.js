/*
 * Payment reminders as a calendar file (.ics) — pure, no DOM access.
 * Works in the browser (window.Reminders) and in Node (module.exports) for testing.
 *
 * Settings: {
 *   when: 'day' | '0' | '1' | '2' | '3' | '5' | '7'   days before the payment, or 'day': a day of the month
 *   day:  1-31, used when `when` is 'day'
 *   time: 'HH:MM', on the user's own clock
 *   span: '12' | '24' | 'all'                         how many payments ahead
 *   each: true for one reminder per loan, false for one per payment date
 *   id:   random, keeps the same payment's reminder recognisable when it is exported again
 * }
 */
(function (root) {
  'use strict';
  const C = root.Calc || (typeof require !== 'undefined' ? require('./calc.js') : null);

  const WHEN = ['0', '1', '2', '3', '5', '7', 'day'];
  const SPAN = ['12', '24', 'all'];
  const MINUTES = 15; // length of the calendar entry
  const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');

  /** Fill gaps and drop anything unexpected (settings may come from a shared link). */
  function clean(s) {
    const o = s && typeof s === 'object' ? s : {};
    const pick = (v, list, d) => (list.includes(String(v)) ? String(v) : d);
    return {
      when: pick(o.when, WHEN, '1'),
      day: /^\d{1,2}$/.test(String(o.day ?? '')) ? String(o.day) : '28',
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time) ? o.time : '09:00',
      span: pick(o.span, SPAN, '12'),
      each: o.each === true,
      id: /^[a-z0-9]{8}$/.test(o.id) ? o.id : newId(),
    };
  }

  /** The day to remind on, for a payment due on day number `due`. */
  function remindDay(due, { when, day }) {
    if (when !== 'day') return due - Number(when);
    // The last such day up to the payment: "28" is 28 Dec for 1 Jan. Short months use their last day.
    const { y, m, d } = C.ymd(due);
    const back = Number(day) <= d ? 0 : 1;
    const first = C.firstOf(y, m - back);
    return Math.min(first + Number(day) - 1, C.nextFirst(first) - 1);
  }

  /**
   * The reminders to make.
   * pf: from Calc.portfolio. now: { day: day number, minute: minutes into the day }, on the user's clock.
   * Returns { items, missed } or { error: 'day' | 'time' }.
   *   items:  [{ uid, day, minute, due, name, amount, parts: [{ name, payment, interest, principal }] }]
   *   missed: payments still to come whose reminder time has already gone.
   */
  function plan(pf, s, now) {
    const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s.time || '');
    if (!t) return { error: 'time' };
    if (s.when === 'day' && !(Number.isInteger(Number(s.day)) && s.day >= 1 && s.day <= 31)) return { error: 'day' };
    const minute = t[1] * 60 + Number(t[2]);
    const ahead = pf.selected.rows
      .map((r) => ({
        due: r.due,
        // Nothing to pay in a payment break, so nothing to remind about.
        parts: pf.loans.flatMap((l) => {
          const p = r.per[l.idx];
          return p && p.payment > 0.005 ? [{ idx: l.idx, name: l.name, payment: p.payment, interest: p.interest - p.added, principal: p.principal }] : [];
        }),
      }))
      .filter((r) => r.due >= now.day && r.parts.length)
      .slice(0, s.span === 'all' ? undefined : Number(s.span));

    const items = [], missed = [];
    for (const r of ahead) {
      const day = remindDay(r.due, s);
      if (day < now.day || (day === now.day && minute <= now.minute)) { missed.push({ due: r.due, amount: total(r.parts) }); continue; }
      const date = C.isoDay(r.due).replace(/-/g, '');
      const groups = s.each ? r.parts.map((p) => [p]) : [r.parts];
      for (const parts of groups) {
        items.push({
          uid: `${s.id}-${date}${s.each ? `-${parts[0].idx + 1}` : ''}@interest-calculator`,
          day, minute, due: r.due, parts, amount: total(parts), name: parts.length === 1 ? parts[0].name : '',
        });
      }
    }
    return { items, missed };
  }
  const total = (parts) => parts.reduce((sum, p) => sum + p.payment, 0);

  /* ------------------------------ The file ------------------------------ */
  const esc = (v) => String(v).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const bytes = (ch) => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  /** Lines may be at most 75 bytes; longer ones continue on the next line after a space. */
  function fold(line) {
    let out = '', n = 0;
    for (const ch of line) {
      const b = bytes(ch);
      if (n + b > 75) { out += '\r\n '; n = 1; }
      out += ch; n += b;
    }
    return out;
  }
  const pad = (n) => String(n).padStart(2, '0');
  /** A date and time with no time zone: 9:00 stays 9:00 wherever the user is. */
  function stamp(day, minute) {
    const d = day + Math.floor(minute / 1440), m = minute % 1440;
    return `${C.isoDay(d).replace(/-/g, '')}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
  }

  /**
   * The .ics text. title(item) and details(item) give the wording.
   * SEQUENCE grows with time, so a calendar that supports it replaces the older copy of a reminder.
   */
  function ics(items, { title, details, url, at = new Date() }) {
    const made = `${at.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
    const seq = Math.max(0, Math.floor((at.getTime() - Date.UTC(2026, 0, 1)) / 60000));
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Interest and Loan Calculator//Payment reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Loan payments'];
    for (const it of items) {
      const text = esc(title(it));
      lines.push(
        'BEGIN:VEVENT', `UID:${it.uid}`, `DTSTAMP:${made}`, `SEQUENCE:${seq}`,
        `DTSTART:${stamp(it.day, it.minute)}`, `DTEND:${stamp(it.day, it.minute + MINUTES)}`,
        `SUMMARY:${text}`, `DESCRIPTION:${esc(details(it))}`, ...(url ? [`URL:${url}`] : []), 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT',
      );
    }
    lines.push('END:VCALENDAR');
    return `${lines.map(fold).join('\r\n')}\r\n`;
  }

  /* ------------------------------ What was added before ------------------------------ */
  const mark = (it) => `${it.uid}|${it.day}|${it.minute}|${it.amount.toFixed(2)}`;
  /** To remember after an export. */
  const record = (items, today) => ({ on: today, last: items.at(-1).due, marks: items.map(mark) });
  /** Whether reminders still to come differ from the ones exported before. */
  function changed(items, rec, now) {
    const had = new Set(rec.marks), have = new Set(items.map(mark));
    const isAhead = (m) => { const [, day, minute] = m.split('|'); return +day > now.day || (+day === now.day && +minute > now.minute); };
    return items.some((it) => it.due <= rec.last && !had.has(mark(it))) || rec.marks.some((m) => isAhead(m) && !have.has(m) && items.length > 0 && dueOf(m) <= items.at(-1).due);
  }
  const dueOf = (m) => { const d = /-(\d{4})(\d{2})(\d{2})/.exec(m); return C.dayNum(`${d[1]}-${d[2]}-${d[3]}`); };

  const api = { WHEN, SPAN, clean, remindDay, plan, ics, record, changed };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Reminders = api;
})(typeof window !== 'undefined' ? window : globalThis);
