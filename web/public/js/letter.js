/*
 * Finds a loan's details in the text of a bank's letter: a sanction letter, a key facts statement or a
 * statement of account. letter-read.js gets the text out of the file; this only looks at words and where they stand.
 * Nothing found here is used until the person has checked it.
 *
 *   Letter.find(words)  → { amount: { value, seen }, rate, months, emi, start, name, match, rupees }
 *   words: [{ text, x0, x1, y0, y1, page }], in any unit as long as it is the same one
 */
(function (root) {
  'use strict';

  /* ------------------------------ Text ------------------------------ */
  // Hindi and Gujarati digits, and the kinds of dash and space letters use.
  const plain = (s) => s.replace(/[०-९]/g, (c) => c.charCodeAt(0) - 0x966).replace(/[૦-૯]/g, (c) => c.charCodeAt(0) - 0xae6)
    .replace(/[‐-―−]/g, '-').replace(/[\u00a0\u2000-\u200d\ufeff]/g, ' ');

  /** Words into lines, top to bottom, wherever on the page they were found: a table's columns become rows again. */
  function linesOf(words) {
    const lines = [];
    const list = words.map((w) => ({ ...w, text: plain(w.text).trim() })).filter((w) => w.text);
    list.sort((a, b) => a.page - b.page || (a.y0 + a.y1) - (b.y0 + b.y1));
    for (const w of list) {
      const mid = (w.y0 + w.y1) / 2, h = w.y1 - w.y0;
      const line = lines.slice(-4).findLast((l) => l.page === w.page && Math.abs(l.mid - mid) < Math.max(l.h, h) * 0.5);
      if (!line) { lines.push({ page: w.page, mid, h, words: [w] }); continue; }
      line.words.push(w);
      line.mid += (mid - line.mid) / line.words.length;
      line.h = Math.max(line.h, h);
    }
    for (const l of lines) {
      l.words.sort((a, b) => a.x0 - b.x0);
      l.text = '';
      for (const w of l.words) { if (l.text) l.text += ' '; w.at = l.text.length; l.text += w.text; }
    }
    return lines;
  }

  /* ------------------------------ Values ------------------------------ */
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DATES = [
    [/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (m) => [m[1], m[2], m[3]]],
    [/\b(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(\d{4}|\d{2})\b/g, (m, us) => (+m[1] > 12 || (!us && +m[2] <= 12) ? [m[3], m[2], m[1]] : [m[3], m[1], m[2]])],
    [/\b(\d{1,2})(?:st|nd|rd|th)?[\s,-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s,.'-]*(\d{4}|\d{2})\b/gi, (m) => [m[3], MONTHS.indexOf(m[2].toLowerCase()) + 1, m[1]]],
    [/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s.]*(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{4})\b/gi, (m) => [m[3], MONTHS.indexOf(m[1].toLowerCase()) + 1, m[2]]],
  ];
  /** Every real date in the text: [{ value: '2025-04-05', at, end }]. us: 4/5/2025 is the 5th of April. */
  function datesIn(text, us = false) {
    const found = [];
    for (const [re, read] of DATES) for (const m of text.matchAll(re)) {
      let [y, mo, d] = read(m, us).map(Number);
      if (y < 100) y += 2000;
      const t = new Date(Date.UTC(y, mo - 1, d));
      if (y < 1990 || y > 2100 || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) continue;
      if (found.some((f) => m.index < f.end && f.at < m.index + m[0].length)) continue;
      found.push({ value: t.toISOString().slice(0, 10), at: m.index, end: m.index + m[0].length });
    }
    return found.sort((a, b) => a.at - b.at);
  }

  const MONEY = /(?:rs|inr|usd|aud|cad|nzd|sgd|aed|zar|gbp|eur|chf|[₹$£€¥`])\s?[.:]?\s*$/i;
  const SCALE = [[/^\s*(?:lakhs?|lacs?)\b/i, 1e5], [/^\s*(?:crores?|cr)\b/i, 1e7], [/^\s*(?:millions?|mn)\b/i, 1e6]];
  const YEARS = /^[\s(]*(?:years?|yrs?|वर्ष|साल|વર્ષ)/i, MONTH = /^[\s(]*(?:months?|mths?|mos\b|महीन|माह|મહિના|માસ)/i;

  /** Every number in the text that is not part of a date, with what kind it can be. */
  function numbersIn(text, us) {
    const dates = datesIn(text, us), found = [];
    for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
      const at = m.index, end = at + m[0].length;
      if (dates.some((d) => at < d.end && d.at < end)) continue;
      const before = text.slice(Math.max(0, at - 8), at), after = text.slice(end, end + 16);
      const money = MONEY.test(before);
      if (!money && (/[a-z]{2}[-/]?$/i.test(before) || /^[-/]?[a-z]*\d/i.test(after) || /\d[-/.]$/.test(before))) continue; // part of a reference number
      let raw = m[0].replace(/,+$/, '');
      // 8,50,000 is never written 735,00,000: there the ₹ was read as a digit.
      if (/^\d{3}(,\d\d)+,\d{3}(\.|$)/.test(raw)) raw = raw.slice(1);
      let value = parseFloat(raw.replace(/,/g, ''));
      const scale = SCALE.find(([re]) => re.test(after));
      if (scale) value *= scale[1];
      const percent = /^\s*(?:%|per\s?cent|p\.?\s?a\b)/i.test(after), years = YEARS.test(after), month = MONTH.test(after);
      found.push({ value, at, end, percent, years, month, money: money || !!scale || (/,\d{3}(\.|$)/.test(raw) && !percent && !years && !month), whole: Number.isInteger(value), bare: !percent && !years && !month });
    }
    return found;
  }

  // What each kind of detail looks like. `named`: the words before it said it all, so a number without its sign will do.
  const READ = {
    amount: (text, { us }) => numbersIn(text, us).filter((n) => n.bare && n.value >= 1000 && n.value < 1e11 && (n.money || n.value >= 10000)),
    emi: (text, { us }) => numbersIn(text, us).filter((n) => n.bare && n.value >= 50 && n.value < 1e9 && (n.money || n.value >= 500)),
    rate(text, { us, named }) {
      const list = numbersIn(text, us).filter((n) => n.value >= 0.1 && n.value <= 60 && (n.percent || (named && n.bare && !n.money)));
      // "8.90% + 0.25% = 9.15%": the last one is what is charged.
      const sum = /(=|\bi\.?\s?e\b|(?:present|current|effective)ly)[^%]*$/i;
      const last = list.findLast((n) => n.percent && sum.test(text.slice(0, n.at)));
      return last ? [last, ...list.filter((n) => n !== last)] : list;
    },
    months(text, { us, named }) {
      const list = numbersIn(text, us).filter((n) => n.whole || n.years), out = [];
      for (let i = 0; i < list.length; i++) {
        const n = list[i], next = list[i + 1];
        if (n.years) {
          const more = next?.month && next.at - n.end < 24 ? next : null;
          if (more) i++;
          out.push({ ...n, end: more ? more.end : n.end, value: more ? (more.value < 12 ? n.value * 12 + more.value : more.value) : Math.round(n.value * 12) });
        } else if (n.month || (named && n.bare && !n.money)) out.push(n);
      }
      return out.filter((n) => n.value >= 2 && n.value <= 600);
    },
    date: (text, { us }) => datesIn(text, us),
  };

  /* ------------------------------ What the details are called ------------------------------ */
  // [words, points, named]. The best supported one wins, unless the EMI shows another is right (see `choose`).
  const INSTALMENT = 'inst?al+ments?';
  const NAMES = {
    amount: [
      [/(?:sanctioned|approved)\s+(?:loan\s+|limit\s+)?(?:amount|limit)|(?:loan\s+)?amount\s+(?:of\s+(?:the\s+)?loan\s+)?(?:sanctioned|approved|financed)|loan\s+sanctioned/gi, 10],
      [/loan\s+(?:amount|value)|amount\s+of\s+(?:the\s+)?(?:loan|credit)|(?:finance|facility|credit|principal|borrowed)\s+amount|loan\s+principal/gi, 9],
      [/(?:लोन|ऋण|स्वीकृत)\s*(?:की\s*)?(?:राशि|रकम)|(?:લોનની|લોન|મંજૂર)\s*(?:રકમ|રાશિ)/g, 9],
      [/disburse(?:d|ment)\s+amount|amount\s+disbursed/gi, 7],
      [/(?:loan|credit|facility|limit|sum)\s+(?:of|for)(?=\s*(?:up\s*to\s*)?(?:rs|inr|[₹$£€`\d]))/gi, 6],
    ],
    rate: [
      [/(?:final|effective|applicable)\s+(?:interest\s+)?rate(?!\s*%?\s*\(?apr)(?:\s+of\s+interest)?/gi, 11, true],
      [/rate\s+of\s+interest|interest\s+rate|\br\.?\s?o\.?\s?i\b\.?/gi, 10, true],
      [/ब्याज\s*(?:की\s*)?दर|(?:વ્યાજનો|વ્યાજ)\s*દર/g, 10, true],
      [/interest\s+(?:will\s+be\s+|shall\s+be\s+|is\s+)?(?:charged\s+|payable\s+)?(?:at|@)(?:\s+the\s+rate\s+of)?/gi, 7],
      [/(?:^|\s)(?:at|@)(?=\s*\d+(?:\.\d+)?\s*%\s*(?:p\.?\s?a|per\s+annum|fixed|floating|interest|reducing))/gi, 5],
    ],
    months: [
      [new RegExp(`(?:number|no\\.?|nos\\.?)\\s+of\\s+(?:equated\\s+)?(?:monthly\\s+)?(?:emis?|epis?|${INSTALMENT}|payments)`, 'gi'), 10, true],
      [/loan\s+(?:term|period|tenure|tenor|duration)|(?:term|period|tenure|tenor)\s+of\s+(?:the\s+)?loan|repayment\s+(?:period|term|tenure|tenor)|\btenure\b|\btenor\b/gi, 9, true],
      [/अवधि|(?:લોનની\s*)?(?:મુદત|અવધિ)/g, 9, true],
      [/(?:re)?payable\s+(?:over|in|within)|for\s+a\s+(?:period|term)\s+of|over\s+a\s+(?:period|term)\s+of/gi, 7, true],
    ],
    emi: [
      [new RegExp(`\\bemi\\b(?:\\s+amount)?|\\bepi\\b|equated\\s+(?:monthly|periodic)\\s+${INSTALMENT}|(?:monthly\\s+)?${INSTALMENT}\\s+amount|monthly\\s+(?:${INSTALMENT}|payment|repayment|principal\\s*(?:&|and)\\s*interest)`, 'gi'), 10],
      [/मासिक\s*(?:किस्त|किश्त)|(?:માસિક\s*)?હપ્તો|ईएमआई|ઇએમઆઈ/g, 9],
      [new RegExp(`${INSTALMENT}\\s+of`, 'gi'), 7],
    ],
    paid: [ // the day the money was, or will be, paid out
      [/date\s+of\s+(?:first\s+)?disburse?ment|disburse?ment\s+date|disbursed\s+on|loan\s+start\s+date|(?:loan\s+)?account\s+open(?:ing|ed)\s+(?:date|on)/gi, 10],
    ],
    first: [ // the first EMI
      [new RegExp(`(?:first|1st)\\s+(?:emi|epi|(?:monthly\\s+)?${INSTALMENT}|payment)(?:\\s+(?:due\\s+)?(?:date|on))?|(?:emi|epi|${INSTALMENT}|repayment)\\s+(?:start|commencement|begin)\\w*(?:\\s+(?:date|from|on))?|commencement\\s+of\\s+(?:re)?payments?`, 'gi'), 10],
    ],
    written: [[/\bdated?\b|दिनांक|તારીખ/gi, 5]], // the letter's own date
  };
  const KIND = { paid: 'date', first: 'date', written: 'date' };
  // Words that make it another detail with the same name in it.
  const NOT = {
    amount: /fees?\b|charges?|insurance|premium|margin|over\s?due|out\s?standing|balance|(?:emi|epi|instal\w*)\s*$|property|cost\s+of|minimum|penal/i,
    rate: /penal|over\s?due|default|late\b|delay|apr\b|annual\s+percentage|benchmark|spread|margin|repo\b|\b[er]?[mbrl]{1,2}lr\b|reset|gst|tax|fees?\b|charges?|foreclos|pre-?\s?pay|insurance|deposit/i,
    months: /residual|balance|remaining|lock|notice|insurance|paid\b|reset|morator|holiday/i,
    emi: /pre-?\s?emi|over\s?due|(?:number|no\.?|nos\.?)\s+of\s*$|bounce|charges?|penal|broken|first|last|due\s+date/i,
    paid: /(?!)/, first: /(?!)/, written: /birth|expiry|valid|due|first|disburs|instal|emi\b|commence/i,
  };
  const everyName = Object.entries(NAMES).flatMap(([field, list]) => list.filter(([, points]) => points >= 9).map(([re]) => [field, re]));

  /** Where the next detail starts, so one label doesn't take another's value. */
  function nextName(text, from, own) {
    let at = text.length;
    for (const [field, re] of everyName) {
      if (field === own) continue;
      for (const m of text.matchAll(re)) if (m.index >= from) { at = Math.min(at, m.index); break; }
    }
    return at;
  }

  /** Up to the value and a little further, in whole words. */
  function cut(text, end) {
    let to = Math.min(text.length, end + 14);
    if (to < text.length && text[to] !== ' ') to = Math.max(end, text.lastIndexOf(' ', to));
    return text.slice(0, to).replace(/\s+/g, ' ').trim();
  }

  /** Every place a detail is named, with the value beside it, below it or on the next line. */
  function candidates(lines, field, us) {
    const kind = KIND[field] || field, found = [];
    lines.forEach((line, i) => {
      for (const [re, points, named = false] of NAMES[field]) for (const m of line.text.matchAll(re)) {
        const s = m.index, e = s + m[0].length;
        const around = line.text.slice(Math.max(0, s - 28), s).split(/[.;:]\s|\d/).at(-1);
        const stop = nextName(line.text, e, field), rest = line.text.slice(e, stop);
        const add = (text, less, seen) => {
          const [v] = READ[kind](text, { us, named });
          if (!v) return false;
          // What stands between the name and its value counts too: "interest rate on overdue amounts 24%".
          if (NOT[field].test(around) || NOT[field].test(text.slice(0, v.at))) return true;
          found.push({ value: v.value, points: points - less, seen: seen(v), page: line.page });
          return true;
        };
        if (add(rest, 0, (v) => cut(m[0] + rest, m[0].length + v.end))) continue;
        const under = line.words.filter((w) => w.at < e && w.at + w.text.length > s);
        const x0 = Math.min(...under.map((w) => w.x0)), x1 = Math.max(...under.map((w) => w.x1));
        const below = lines.slice(i + 1, i + 4).filter((l) => l.page === line.page && l.mid - line.mid < line.h * 7);
        // Running text carries on at the start of the next line.
        const goesOn = () => stop === line.text.length && below[0]
          && add(`${rest} ${below[0].text.slice(0, 60)}`, 2, (v) => cut(`${m[0]}${rest} ${below[0].text}`, m[0].length + v.end));
        if (/\b(?:of|is|at|for|to)\s*$/i.test(rest) && goesOn()) continue;
        // Column headings: the value is in one of the next rows, under the name.
        if (below.some((l) => { const t = l.words.filter((w) => w.x1 > x0 && w.x0 < x1).map((w) => w.text).join(' '); return t && add(t, 1, (v) => cut(`${m[0]} ${t}`, m[0].length + 1 + v.end)); })) continue;
        goesOn();
      }
    });
    return found;
  }

  /** "48 equated monthly instalments of Rs. 12,683": the number stands before its name. */
  function fromSentences(lines, us) {
    const text = lines.map((l) => l.text).join(' '), months = [], emi = [];
    const re = new RegExp(`(\\d{1,3})\\s*(?:\\([a-z\\s-]+\\)\\s*)?(?:equated\\s+|equal\\s+)?(?:monthly\\s+)(?:${INSTALMENT}|payments|emis?)`, 'gi');
    for (const m of text.matchAll(re)) {
      const n = Number(m[1]), after = text.slice(m.index + m[0].length, m.index + m[0].length + 40);
      if (n >= 2 && n <= 600) months.push({ value: n, points: 8, seen: m[0] });
      const [v] = /^\s*(?:of|@|at)\b/i.test(after) ? READ.emi(after, { us }) : [];
      if (v) emi.push({ value: v.value, points: 8, seen: `${m[0]}${after.slice(0, v.end)}` });
    }
    return { months, emi };
  }

  /* ------------------------------ Putting them together ------------------------------ */
  const emiFor = (amount, rate, months) => { const r = rate / 1200; return r > 0 ? (amount * r) / (1 - (1 + r) ** -months) : amount / months; };
  const same = (a, b) => Math.abs(a - b) <= Math.max(2, b * 0.005); // banks round, and some count days

  /** The best few, each value once. Said twice counts a little more. */
  function ranked(list) {
    const by = new Map();
    for (const c of list) {
      const had = by.get(c.value);
      if (!had) by.set(c.value, { ...c }); else { if (c.points > had.points) Object.assign(had, c); had.points += 0.5; }
    }
    return [...by.values()].sort((a, b) => b.points - a.points).slice(0, 5);
  }

  /** The likeliest set. A set whose EMI is the one in the letter beats everything else. */
  function choose({ amount, rate, months, emi }) {
    let best = null;
    for (const a of amount) for (const r of rate) for (const n of months) for (const e of emi) {
      const points = a.points + r.points + n.points + e.points;
      if (same(emiFor(a.value, r.value, n.value), e.value) && (!best || points > best.points)) best = { amount: a, rate: r, months: n, emi: e, points };
    }
    if (best) return { amount: best.amount, rate: best.rate, months: best.months, emi: best.emi, match: true };
    const top = { amount: amount[0], rate: rate[0], months: months[0], emi: emi.find((e) => e.value < (amount[0]?.value ?? Infinity)) };
    return { ...top, match: top.amount && top.rate && top.months && top.emi ? false : null };
  }

  /** The name of the EMI may be misread or missing. An amount that is just what the loan's EMI works out to is it. */
  function spotEmi(got, lines, us) {
    if (got.emi || !got.amount || !got.rate || !got.months) return;
    const emi = emiFor(got.amount.value, got.rate.value, got.months.value);
    for (const l of lines) for (const n of numbersIn(l.text, us)) {
      if (n.money && Math.abs(n.value - emi) <= Math.max(1, emi * 0.001)) { Object.assign(got, { emi: { value: n.value, seen: l.text.slice(n.at, n.end) }, match: true }); return; }
    }
  }

  /** With an EMI and two of the three, the third follows. */
  function workOut(got) {
    const { amount: a, rate: r, months: n, emi: e } = got;
    if (!e || [a, r, n].filter(Boolean).length !== 2) return;
    if (!n) {
      const i = r.value / 1200, left = 1 - (a.value * i) / e.value;
      const months = left > 0 ? Math.round(-Math.log(left) / Math.log(1 + i)) : 0;
      if (months >= 2 && months <= 600 && same(emiFor(a.value, r.value, months), e.value)) got.months = { value: months, worked: true };
    } else if (!r) {
      let lo = 0, hi = 60;
      if (e.value * n.value <= a.value || emiFor(a.value, hi, n.value) < e.value) return;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (emiFor(a.value, mid, n.value) < e.value) lo = mid; else hi = mid; }
      got.rate = { value: Math.round(lo * 100) / 100, worked: true };
    } else {
      const i = r.value / 1200, whole = (e.value * (1 - (1 + i) ** -n.value)) / i, round = Math.round(whole / 1000) * 1000;
      got.amount = { value: same(emiFor(round, r.value, n.value), e.value) ? round : Math.round(whole), worked: true };
    }
    if (got.amount && got.rate && got.months) got.match = true;
  }

  const KINDS = [
    ['Home loan', /(?:home|housing|house)\s+loan/gi], ['Loan against property', /loan\s+against\s+property|\blap\b/gi], ['Two-wheeler loan', /two[\s-]?wheeler\s+loan|bike\s+loan/gi],
    ['Car loan', /(?:car|vehicle|auto(?:mobile)?)\s+(?:loan|finance)/gi], ['Personal loan', /personal\s+loan/gi], ['Education loan', /(?:education(?:al)?|student)\s+loan/gi],
    ['Gold loan', /gold\s+loan/gi], ['Business loan', /(?:business|msme)\s+loan/gi], ['Mortgage', /\bmortgage\s+loan|\bmortgage\b/gi],
  ];

  /** The loan starts when the money is paid out; without that date, a month before the first EMI, or when the letter was written. */
  function startOf(lines, us) {
    const top = (field) => ranked(candidates(lines, field, us))[0];
    const paid = top('paid');
    if (paid) return { ...paid, how: 'paid' };
    const first = top('first');
    if (first) {
      const [y, m] = first.value.split('-').map(Number); // payments here are on the 1st
      return { ...first, value: new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10), how: 'first', first: first.value };
    }
    const own = top('written') || lines.slice(0, 15).flatMap((l) => datesIn(l.text, us).map((d) => ({ value: d.value, seen: l.text.slice(d.at, d.end) })))[0];
    return own && { ...own, how: 'written' };
  }

  const RUPEES = /₹|\brs\.?\s?\d|\binr\b|\brupees\b|\b(?:lakhs?|lacs?|crores?)\b|\b\d{1,2}(?:,\d\d)+,\d{3}\b/i;

  /** us: dates are month first, unless the letter is in rupees: the phone may be set to US English. */
  function find(words, { us = false } = {}) {
    const lines = linesOf(words), rupees = lines.some((l) => RUPEES.test(l.text));
    us &&= !rupees;
    const said = fromSentences(lines, us);
    const list = (field) => ranked([...candidates(lines, field, us), ...(said[field] || [])]);
    const got = choose({ amount: list('amount'), rate: list('rate'), months: list('months'), emi: list('emi') });
    spotEmi(got, lines, us);
    workOut(got);
    const start = startOf(lines, us), text = lines.map((l) => l.text).join('\n');
    if (start) got.start = start;
    const kind = KINDS.map(([name, re]) => [name, (text.match(re) || []).length]).sort((a, b) => b[1] - a[1])[0];
    if (kind[1]) got.name = { value: kind[0] };
    got.rupees = rupees;
    return got;
  }

  const Letter = { find, linesOf, datesIn, numbersIn, emiFor, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = Letter;
  else root.Letter = Letter;
})(typeof window !== 'undefined' ? window : globalThis);
