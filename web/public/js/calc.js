/*
 * Pure calculation engine — no DOM access.
 * Works in the browser (window.Calc) and in Node (module.exports) for testing.
 */
(function (root) {
  'use strict';

  const EPS = 1e-9;

  /** Periods per year for each frequency key. */
  const FREQ = {
    daily: 365,
    weekly: 52,
    fortnightly: 26,
    monthly: 12,
    bimonthly: 6,
    quarterly: 4,
    thrice: 3,
    halfyearly: 2,
    yearly: 1,
  };

  const FREQ_LABEL = {
    daily: 'Daily',
    weekly: 'Weekly',
    fortnightly: 'Fortnightly',
    monthly: 'Monthly',
    bimonthly: 'Bi-monthly',
    quarterly: 'Quarterly',
    thrice: 'Thrice-yearly',
    halfyearly: 'Half-yearly',
    yearly: 'Yearly',
    continuous: 'Continuously',
  };

  function num(v, d = 0) {
    const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : d;
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /* ------------------------------------------------------------------ */
  /* Compound / simple interest with deposits & withdrawals              */
  /* ------------------------------------------------------------------ */

  /**
   * Event-driven simulation. Interest accrues continuously in simple form
   * between events and is credited at each compounding point (or at maturity).
   *
   * p = {
   *   initial, rate (annual %, may be negative), years, months,
   *   mode: 'compound' | 'simple',
   *   compoundFreq: key of FREQ | 'continuous',
   *   contribution (per period; negative = withdrawal),
   *   contribFreq, contribTiming: 'end' | 'start',
   *   contribChangeType: 'none' | 'percent' | 'amount', contribChangeValue,
   *   contribStart (years from start), contribEnd (years from start, blank = term end),
   *   lumps: [{ year, amount }]   (amount negative = withdrawal)
   * }
   */
  function compound(p) {
    const T = clamp(num(p.years) + num(p.months) / 12, 0, 200);
    const r = num(p.rate) / 100;
    const mode = p.mode === 'simple' ? 'simple' : 'compound';
    const cfKey = p.compoundFreq || 'monthly';
    const continuous = cfKey === 'continuous' && mode === 'compound';
    const nc = continuous ? 0 : (FREQ[cfKey] || 12);
    const nd = FREQ[p.contribFreq] || 12;
    const initial = num(p.initial);
    const base = num(p.contribution);
    const cStart = clamp(num(p.contribStart, 0), 0, T);
    const cEndRaw = p.contribEnd === '' || p.contribEnd == null ? T : num(p.contribEnd, T);
    const cEnd = clamp(cEndRaw, cStart, T);
    const changeType = p.contribChangeType || 'none';
    const changeVal = num(p.contribChangeValue);
    const startTiming = p.contribTiming === 'start';

    const events = new Map();
    const ev = (t) => {
      const key = Math.round(t * 1e7);
      let e = events.get(key);
      if (!e) {
        e = { t, comp: false, contrib: 0, lumpIn: 0, lumpOut: 0, month: 0 };
        events.set(key, e);
      }
      return e;
    };

    ev(0);
    // Compounding / crediting points
    if (!continuous) {
      for (let k = 1; k / nc <= T + EPS; k++) ev(k / nc).comp = true;
    }
    if (T > 0) ev(T).comp = true; // accrued interest is credited at maturity

    // Month markers for the schedule
    const totalMonths = Math.ceil(T * 12 - EPS);
    for (let m = 1; m <= totalMonths; m++) ev(Math.min(m / 12, T)).month = m;

    // Regular contributions / withdrawals
    let contribCount = 0;
    if (base !== 0 && T > 0) {
      for (let j = 0; j < 500000; j++) {
        const t = cStart + (j + (startTiming ? 0 : 1)) / nd;
        if (startTiming ? t >= cEnd - EPS : t > cEnd + EPS) break;
        const yearIdx = Math.floor(j / nd + EPS);
        let amt = base;
        if (changeType === 'percent') amt = base * Math.pow(1 + changeVal / 100, yearIdx);
        else if (changeType === 'amount') amt = base + changeVal * yearIdx * Math.sign(base || 1);
        ev(t).contrib += amt;
        contribCount++;
      }
    }

    // One-off lump sums
    for (const l of p.lumps || []) {
      const a = num(l.amount);
      if (!a) continue;
      const e = ev(clamp(num(l.year), 0, T));
      if (a > 0) e.lumpIn += a; else e.lumpOut += -a;
    }

    const list = [...events.values()].sort((a, b) => a.t - b.t);

    let B = initial;      // compound balance
    let P = initial;      // simple: principal
    let I = 0;            // simple: credited interest
    let A = 0;            // accrued, not yet credited
    let tPrev = 0;
    let totIn = Math.max(initial, 0);
    let totOut = Math.max(-initial, 0);
    let totInt = 0;
    let agg = { dep: 0, wd: 0, int: 0 };
    // The same flows in today's money, when an inflation rate is given.
    const inflation = Math.max(0, num(p.inflation));
    let realIn = 0, realOut = 0, realBal = initial, realNet = initial, realAgg = { dep: 0, wd: 0 };
    const months = [];
    const bal = () => (mode === 'compound' ? B : P + I);

    for (const e of list) {
      const dt = e.t - tPrev;
      if (dt > 0) {
        if (continuous) {
          const nb = B * Math.exp(r * dt);
          agg.int += nb - B; totInt += nb - B; B = nb;
        } else if (mode === 'compound') {
          A += B * r * dt;
        } else {
          A += P * r * dt;
        }
      }
      tPrev = e.t;

      if (e.comp && A !== 0) {
        if (mode === 'compound') B += A; else I += A;
        agg.int += A; totInt += A; A = 0;
      }

      const flow = (flowIn, flowOut) => {
        const net = flowIn - flowOut;
        if (net === 0 && !flowIn) return;
        if (mode === 'compound') B += net; else P += net;
        agg.dep += flowIn; agg.wd += flowOut;
        totIn += flowIn; totOut += flowOut;
        const lvl = priceLevel(inflation, e.t);
        realAgg.dep += flowIn / lvl; realAgg.wd += flowOut / lvl;
        realIn += flowIn / lvl; realOut += flowOut / lvl;
      };
      const regIn = Math.max(e.contrib, 0), regOut = Math.max(-e.contrib, 0);
      flow((startTiming ? 0 : regIn) + e.lumpIn, (startTiming ? 0 : regOut) + e.lumpOut);

      if (e.month) {
        months.push({
          period: e.month, t: e.t,
          deposits: agg.dep, withdrawals: agg.wd, interest: agg.int,
          balance: bal(),
        });
        if (inflation) {
          const b = bal() / priceLevel(inflation, e.t), net = realAgg.dep - realAgg.wd;
          realNet += net;
          // What is left after prices rose: the real balance less what was put in, so it can be negative.
          months.at(-1).today = { deposits: realAgg.dep, withdrawals: realAgg.wd, interest: b - realBal - net, balance: b, cumNet: realNet, cumInterest: b - realNet };
          realBal = b; realAgg = { dep: 0, wd: 0 };
        }
        agg = { dep: 0, wd: 0, int: 0 };
      }
      // Paid as a period starts, so it belongs to the month that begins here, not the one that just ended.
      if (startTiming) flow(regIn, regOut);
    }

    // Yearly roll-up
    const years = [];
    for (let y = 0; y * 12 < months.length; y++) {
      const slice = months.slice(y * 12, y * 12 + 12);
      years.push({
        period: y + 1,
        t: slice[slice.length - 1].t,
        partial: slice.length < 12,
        deposits: sum(slice, 'deposits'),
        withdrawals: sum(slice, 'withdrawals'),
        interest: sum(slice, 'interest'),
        balance: slice[slice.length - 1].balance,
      });
      if (inflation) {
        const r = slice.map((m) => m.today), last = r[r.length - 1];
        years[y].today = { deposits: sum(r, 'deposits'), withdrawals: sum(r, 'withdrawals'), interest: sum(r, 'interest'), balance: last.balance, cumNet: last.cumNet, cumInterest: last.cumInterest };
      }
    }
    addCumulative(months, initial);
    addCumulative(years, initial);

    let ear = null;
    if (mode === 'compound') ear = continuous ? Math.exp(r) - 1 : Math.pow(1 + r / nc, nc) - 1;

    return {
      futureValue: bal(),
      initial,
      totalDeposits: totIn,
      totalWithdrawals: totOut,
      totalInterest: totInt,
      effectiveAnnualRate: ear,
      contributionCount: contribCount,
      termYears: T,
      months,
      years,
      today: inflation ? {
        futureValue: bal() / priceLevel(inflation, T),
        totalDeposits: Math.max(initial, 0) + realIn, totalWithdrawals: Math.max(-initial, 0) + realOut,
        totalInterest: bal() / priceLevel(inflation, T) - initial - realIn + realOut,
      } : null,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Today's money                                                      */
  /* ------------------------------------------------------------------ */

  /** What costs 1 today costs this much after `years`, with prices rising `inflation` % a year. The past counts as today. */
  function priceLevel(inflation, years) { return Math.pow(1 + Math.max(0, num(inflation)) / 100, Math.max(0, years)); }
  /** The same between two day numbers. */
  function priceLevelOn(inflation, day, today) { return priceLevel(inflation, (day - today) / 365.25); }

  /**
   * One side of portfolio() ('selected', 'io' or 'emi') with every amount in today's money.
   * Each payment is converted on its own due date; a prepayment on the due date of its month.
   */
  function sideToday(side, inflation, today) {
    let cum = 0;
    const rows = side.rows.map((r) => {
      const k = 1 / priceLevelOn(inflation, r.due, today);
      cum += r.interest * k;
      return { ...r, interest: r.interest * k, added: r.added * k, principal: r.principal * k, prepaid: r.prepaid * k, payment: r.payment * k,
        balance: r.balance * k, balances: r.balances.map((b) => b * k), cumInterest: cum };
    });
    return { ...side, rows, totalInterest: cum, totalAdded: sum(rows, 'added'), totalPrincipal: sum(rows, 'principal'), totalPrepaid: sum(rows, 'prepaid'), totalPaid: sum(rows, 'payment') };
  }
  /** The interest one loan charges from the day `from` on (default: all of it), in today's money. */
  function interestToday(loan, inflation, today, from = -Infinity) {
    return loan.periods.reduce((t, p) => t + (p.due >= from ? p.interest / priceLevelOn(inflation, p.due, today) : 0), 0);
  }
  /** Totals and yearly balances of loanSchedule(p) in today's money, for a loan starting today. */
  function scheduleToday(sc, p, inflation) {
    const at = (t) => priceLevel(inflation, t);
    let fees = 0;
    if (sc.fees > 0) {
      fees = num(p.feeUpfront);
      for (let m = 1; m <= Math.ceil(sc.lifeYears * 12 - 1e-9); m++) fees += num(p.feeMonthly) / at(m / 12);
      for (let y = 0; y < Math.ceil(sc.lifeYears - 1e-9); y++) fees += num(p.feeAnnual) / at(y); // charged as each year starts
    }
    let cum = 0;
    const cums = sc.rows.map((r) => (cum += r.interest / at(r.t)));
    const totalPaid = sc.rows.reduce((t, r) => t + r.payment / at(r.t), 0);
    return {
      totalInterest: cum, totalPaid, fees, totalCost: totalPaid + fees,
      years: sc.years.map((y, i) => ({ t: y.t, balance: y.balance / at(y.t), cumInterest: cums[Math.min((i + 1) * sc.perYear, cums.length) - 1] })),
    };
  }

  function sum(arr, k) { return arr.reduce((s, x) => s + x[k], 0); }
  function addCumulative(rows, initial) {
    let net = initial, int = 0;
    for (const r of rows) {
      net += r.deposits - r.withdrawals; int += r.interest;
      r.cumNet = net; r.cumInterest = int;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Loans                                                              */
  /* ------------------------------------------------------------------ */

  const LOAN_FREQ = { weekly: 52, fortnightly: 26, monthly: 12 };

  function pmt(L, i, n) {
    if (n <= 0) return L * (1 + i);
    if (Math.abs(i) < 1e-12) return L / n;
    return (L * i) / (1 - Math.pow(1 + i, -n));
  }
  function pv(P, i, n) {
    if (Math.abs(i) < 1e-12) return P * n;
    return (P * (1 - Math.pow(1 + i, -n))) / i;
  }
  function nper(L, i, P) {
    if (Math.abs(i) < 1e-12) return P > 0 ? L / P : Infinity;
    const x = 1 - (L * i) / P;
    if (x <= 0) return Infinity;
    return -Math.log(x) / Math.log(1 + i);
  }

  /**
   * Solve the basic loan equation for one unknown, then return a copy of p
   * with that value filled in. The interest-only period is respected.
   */
  function solveLoan(p) {
    const n = LOAN_FREQ[p.freq] || 12;
    const out = { ...p, error: null, solved: p.solveFor || 'repayment' };
    const L = num(p.amount), P = num(p.repayment), rate = num(p.rate);
    const N = Math.round((num(p.years) + num(p.months) / 12) * n);
    const io = Math.min(Math.max(0, Math.round(num(p.ioYears) * n)), N);
    const Npi = N - io;
    const i = rate / 100 / n;

    switch (out.solved) {
      case 'amount': {
        if (P <= 0) return { ...out, error: 'Enter a repayment amount greater than zero.' };
        if (Npi <= 0) return { ...out, error: 'Loan term must be longer than the interest-only period.' };
        out.amount = round2(pv(P, i, Npi));
        out.fixedRepayment = P;
        break;
      }
      case 'rate': {
        if (L <= 0 || P <= 0 || Npi <= 0) return { ...out, error: 'Enter loan amount, repayment and term.' };
        if (P * Npi < L - 0.005) return { ...out, error: 'Repayment is too low to repay this loan within the term, even at 0%.' };
        let lo = 0, hi = 1000; // annual %
        for (let k = 0; k < 200; k++) {
          const mid = (lo + hi) / 2;
          if (pmt(L, mid / 100 / n, Npi) > P) hi = mid; else lo = mid;
        }
        out.rate = Math.round(((lo + hi) / 2) * 1e4) / 1e4;
        out.fixedRepayment = P;
        break;
      }
      case 'term': {
        if (L <= 0 || P <= 0) return { ...out, error: 'Enter loan amount and repayment.' };
        const k = nper(L, i, P);
        if (!Number.isFinite(k)) return { ...out, error: 'Repayment only covers the interest, so the loan never gets repaid. Increase the repayment.' };
        // Tolerate tiny overshoot caused by a rounded repayment (e.g. 360.0002 → 360).
        const totalPeriods = Math.ceil(k - 0.02) + io;
        const totalMonths = Math.ceil((totalPeriods / n) * 12 - 1e-6);
        out.years = Math.floor(totalMonths / 12);
        out.months = totalMonths % 12;
        out.fixedRepayment = P;
        break;
      }
      default: {
        if (Npi <= 0) {
          out.repayment = round2(L * i);
        } else {
          out.repayment = round2(pmt(L, i, Npi));
        }
      }
    }
    return out;
  }

  /**
   * Full amortization schedule.
   * p = { amount, rate, years, months, freq, ioYears, extra, offset,
   *       rateChanges: [{year, rate}], rateChangeMode: 'keepTerm'|'keepPayment',
   *       fixedRepayment?, feeUpfront, feeMonthly, feeAnnual }
   */
  function loanSchedule(p, { plain = false } = {}) {
    const n = LOAN_FREQ[p.freq] || 12;
    const L = num(p.amount);
    const N = Math.max(1, Math.round((num(p.years) + num(p.months) / 12) * n));
    const io = Math.min(Math.max(0, Math.round(num(p.ioYears) * n)), N);
    const extra = plain ? 0 : Math.max(0, num(p.extra));
    const offset = plain ? 0 : Math.max(0, num(p.offset));
    const keepTerm = p.rateChangeMode !== 'keepPayment';
    const changes = (p.rateChanges || [])
      .filter((c) => c && c.rate !== '' && c.rate != null && c.year !== '' && c.year != null)
      .map((c) => ({ period: Math.max(0, Math.round(num(c.year) * n)), rate: num(c.rate) }))
      .sort((a, b) => a.period - b.period);

    let rate = num(p.rate);
    let i = rate / 100 / n;
    let bal = L;
    let sched = null;
    let firstPI = null;
    let ioPayment = io > 0 ? Math.max(0, L - offset) * i : null;
    let warning = null;
    const rows = [];
    const cap = N + n * 100;
    let k = 0, totInt = 0, totPaid = 0;

    while (bal > 1e-6 && k < cap) {
      for (const c of changes) {
        if (c.period === k) {
          rate = c.rate; i = rate / 100 / n;
          if (k >= io && sched !== null && keepTerm) sched = pmt(bal, i, Math.max(1, N - k));
        }
      }
      const interest = Math.max(0, bal - offset) * i;
      let base;
      if (k < io) {
        base = interest;
      } else {
        if (sched === null) {
          sched = k === io && num(p.fixedRepayment) > 0
            ? num(p.fixedRepayment)
            : pmt(bal, i, Math.max(1, N - k));
          if (firstPI === null) firstPI = sched;
        }
        if (sched + extra <= interest + 1e-9 && interest > 0) {
          // Payment would never reduce the balance: re-amortize over remaining term.
          sched = pmt(bal, i, Math.max(1, N - k));
          warning = 'At some point the repayment no longer covered the interest, so it was recalculated to repay the loan within the term.';
        }
        base = sched;
      }
      let pay = base + extra;
      if (pay >= bal + interest - 1e-9) pay = bal + interest;
      const principal = pay - interest;
      bal -= principal;
      if (Math.abs(bal) < 1e-6) bal = 0;
      totInt += interest; totPaid += pay;
      k++;
      rows.push({ period: k, t: k / n, rate, payment: pay, interest, principal, balance: bal });
    }

    const paidOff = bal <= 1e-6;
    const lifeYears = k / n;
    const fees = plain ? 0 :
      num(p.feeUpfront) + num(p.feeMonthly) * Math.ceil(lifeYears * 12 - 1e-9) + num(p.feeAnnual) * Math.ceil(lifeYears - 1e-9);

    // Yearly roll-up
    const years = [];
    for (let y = 0; y * n < rows.length; y++) {
      const s = rows.slice(y * n, y * n + n);
      years.push({
        period: y + 1, t: s[s.length - 1].t, partial: s.length < n,
        payment: sum(s, 'payment'), interest: sum(s, 'interest'), principal: sum(s, 'principal'),
        balance: s[s.length - 1].balance, rate: s[s.length - 1].rate,
      });
    }
    let ci = 0; for (const r of rows) { ci += r.interest; r.cumInterest = ci; }
    ci = 0; for (const r of years) { ci += r.interest; r.cumInterest = ci; }

    return {
      perYear: n,
      scheduledPeriods: N,
      periods: k,
      paidOff,
      repayment: firstPI ?? sched ?? 0,
      ioPayment,
      totalInterest: totInt,
      totalPaid: totPaid,
      fees,
      totalCost: totPaid + fees,
      lifeYears,
      warning,
      rows,
      years,
    };
  }

  function round2(v) { return Math.round(v * 100) / 100; }

  /* ------------------------------------------------------------------ */
  /* Simple interest                                                    */
  /* ------------------------------------------------------------------ */

  function simple(p) {
    const P = num(p.principal);
    const r = num(p.rate) / 100;
    const t = Math.max(0, num(p.years) + num(p.months) / 12 + num(p.days) / 365);
    const interest = P * r * t;
    const years = [];
    let cum = 0;
    for (let y = 1; y - 1 < t - EPS; y++) {
      const span = Math.min(1, t - (y - 1));
      const it = P * r * span;
      cum += it;
      years.push({ period: y, t: Math.min(y, t), partial: span < 1, interest: it, cumInterest: cum, balance: P + cum });
    }
    const inflation = Math.max(0, num(p.inflation));
    if (inflation) {
      let prev = P;
      for (const x of years) {
        const b = x.balance / priceLevel(inflation, x.t);
        x.today = { interest: b - prev, cumInterest: b - P, balance: b };
        prev = b;
      }
    }
    const compoundMonthly = P * Math.pow(1 + r / 12, 12 * t);
    return {
      principal: P, interest, maturity: P + interest, termYears: t,
      perYear: P * r, perMonth: (P * r) / 12, perDay: (P * r) / 365,
      compoundMonthly, years,
      today: inflation ? { maturity: (P + interest) / priceLevel(inflation, t), interest: (P + interest) / priceLevel(inflation, t) - P, compoundMonthly: compoundMonthly / priceLevel(inflation, t) } : null,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Daily-interest loans, paid on the 1st of every month                */
  /* ------------------------------------------------------------------ */

  // Dates are whole day numbers (days since 1970-01-01, UTC) so DST never shifts a day.
  const DAY_MS = 86400000;
  function dayNum(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if (!m) return NaN;
    const y = +m[1], mo = +m[2], d = +m[3];
    const t = Date.UTC(y, mo - 1, d);
    const dt = new Date(t);
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return NaN;
    return Math.round(t / DAY_MS);
  }
  function ymd(n) { const d = new Date(n * DAY_MS); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
  function isoDay(n) { const { y, m, d } = ymd(n); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  function firstOf(y, m) { return Math.round(Date.UTC(y, m - 1, 1) / DAY_MS); } // m may overflow, Date.UTC normalises
  /** The first day of the month after day n (if n is the 1st, that is a full month later). */
  function nextFirst(n) { const { y, m } = ymd(n); return firstOf(y, m + 1); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return firstOf(y, m + 1) - firstOf(y, m); }

  const DAY_BASIS = {
    act365: 'Actual / 365',
    actact: 'Actual / Actual (leap years)',
    act360: 'Actual / 360',
  };
  function yearLen(n, basis) {
    if (basis === 'act360') return 360;
    if (basis === 'actact') return isLeap(ymd(n).y) ? 366 : 365;
    return 365;
  }
  /** Interest on balance B for each day from a to b inclusive. */
  function accrue(B, r, a, b, basis) {
    if (b < a || !B || !r) return 0;
    if (basis !== 'actact') return (B * r * (b - a + 1)) / yearLen(a, basis);
    let s = 0;
    for (let x = a; x <= b;) {
      const y = ymd(x).y;
      const end = Math.min(b, firstOf(y + 1, 1) - 1);
      s += (B * r * (end - x + 1)) / (isLeap(y) ? 366 : 365);
      x = end + 1;
    }
    return s;
  }

  /** First EMI when the EMI rises by g every 12 instalments, `phase` instalments into the current year, repaying B over n at monthly rate i. */
  function steppedPmt(B, i, n, g, phase = 0) {
    let pv = 0, v = 1;
    for (let j = 0; j < n; j++) { v /= 1 + i; pv += Math.pow(1 + g, Math.floor((phase + j) / 12)) * v; }
    return B / pv;
  }

  /**
   * One loan, interest charged daily on the outstanding balance (start date included)
   * and paid on the 1st of each month for the days of the month before.
   *
   * loan = {
   *   amount, rate (% p.a.), months (number of monthly instalments), start: 'YYYY-MM-DD',
   *   mode: 'emi' (principal + interest) | 'io' (interest only, principal repaid at the end),
   *   prepayMode: 'tenure' (keep EMI, finish sooner) | 'emi' (keep end date, lower EMI),
   *   lumps: [{ date: 'YYYY-MM-DD', amount }]   one-off prepayments that cut the principal,
   *   rateChanges: [{ date: 'YYYY-MM-DD', rate }]  new % p.a. charged from that day (inclusive),
   *   rateMode: 'emi' (recalculate EMI, keep end date) | 'tenure' (keep EMI, end date moves)
   *   stepPct: the EMI rises by this % every 12 instalments (EMI loans only), with
   *   stepMode: 'term' (start lower so the end date stays) | 'sooner' (start at the usual EMI, finish sooner)
   *   holdMonths: a payment break of this many months before the instalments start, with
   *   holdMode: 'add' (pay nothing; the interest is added to the loan) | 'interest' (pay the interest only)
   * }
   * If the start is not the 1st, the first payment is interest for the broken period only
   * (e.g. 14 Nov → paid 1 Dec for 17 days); the instalments then run for `months` months.
   * EMI = standard formula at rate/12; each month's interest is on the actual days at the
   * rate in force on each day, and the last payment clears whatever is left.
   * A rate change or prepayment that resets the EMI takes effect from the instalment due
   * at the end of the month it happens in.
   * Interest added to the loan (in a break, or when a stepped EMI is below the interest) is in
   * each period's `added`: it is charged (`interest`) but not paid, so payment = interest − added + principal.
   */
  function dailyLoan(loan, opt = {}) {
    const basis = opt.basis || 'act365';
    const mode = (opt.mode || loan.mode) === 'io' ? 'io' : 'emi';
    const prepayLowersEmi = loan.prepayMode === 'emi';
    const rateKeepsEmi = loan.rateMode === 'tenure';
    const P0 = Math.max(0, num(loan.amount));
    const rate0 = num(loan.rate);
    const n = Math.max(0, Math.round(num(loan.months)));
    const s = dayNum(loan.start);
    const base = {
      mode, amount: P0, rate: rate0, months: n, start: s, periods: [], emi: 0, totalInterest: 0, totalPrincipal: 0,
      totalPrepaid: 0, totalPaid: 0, ignoredLumps: 0, ignoredRates: 0, rateChanges: [], warnings: [],
    };
    if (!Number.isFinite(s)) return { ...base, error: 'Enter a valid start date.' };
    if (P0 <= 0) return { ...base, error: 'Enter a loan amount greater than zero.' };
    if (n <= 0) return { ...base, error: 'Enter a term of at least 1 month.' };

    const g = mode === 'emi' ? Math.max(0, num(loan.stepPct)) / 100 : 0; // yearly EMI rise
    const stepped = g > 0 && loan.stepMode !== 'sooner';              // first EMI set so the end date stays
    const hold = Math.max(0, Math.round(num(loan.holdMonths)));
    const holdAdds = hold > 0 && loan.holdMode !== 'interest';
    const broken = ymd(s).d !== 1;
    const emiFrom = (broken ? 1 : 0) + hold; // index of the first instalment
    let endK = n + emiFrom - 1;     // index of the last instalment (moves if the EMI is kept on a rate change)
    // EMI over `left` instalments, `phase` instalments into the current step-up year.
    const emiFor = (B, i, left, phase) => round2(stepped ? steppedPmt(B, i, left, g, phase) : pmt(B, i, left));

    // Dated events: prepayments cut the balance, rate changes set the rate, both from the start of that day.
    const events = [];
    for (const l of loan.lumps || []) {
      const a = num(l.amount), d = dayNum(l.date);
      if (!(a > 0) || !Number.isFinite(d)) continue;
      if (d < s) { base.ignoredLumps++; continue; }
      events.push({ d, kind: 'lump', a });
    }
    for (const c of loan.rateChanges || []) {
      const d = dayNum(c.date);
      if (!Number.isFinite(d) || c.rate === '' || c.rate == null || !Number.isFinite(num(c.rate, NaN))) continue;
      if (d <= s) { base.ignoredRates++; continue; }
      events.push({ d, kind: 'rate', r: num(c.rate) });
    }
    events.sort((x, y) => x.d - y.d || (x.kind === 'rate' ? -1 : 1));

    let rate = rate0;
    let emi = mode === 'emi' ? emiFor(P0, rate0 / 1200, n, 0) : 0;
    let bal = P0, from = s, ei = 0, k = 0;
    let resetEmi = false, rateMoved = false, shortWarned = false;
    const out = { ...base, periods: [], totalAdded: 0 };
    const cap = endK + 1200;

    while (k <= endK && k <= cap && bal > 1e-6) {
      const due = nextFirst(from);
      const to = due - 1;
      const open = bal, openRate = rate;
      const segs = [];
      let interest = 0, prepaid = 0, cur = from;
      while (ei < events.length && events[ei].d <= to) {
        const e = events[ei++];
        if (e.d > cur) { segs.push({ a: cur, b: e.d - 1, bal, rate }); interest += accrue(bal, rate / 100, cur, e.d - 1, basis); cur = e.d; }
        if (e.kind === 'lump') {
          const cut = Math.min(e.a, bal);
          bal -= cut; prepaid += cut;
          if (prepayLowersEmi) resetEmi = true;
        } else if (e.r !== rate) {
          rate = e.r; rateMoved = true;
          out.rateChanges.push({ d: e.d, rate });
          if (rateKeepsEmi) rateMoved = 'keep'; else resetEmi = true;
        }
      }
      if (cur <= to) { segs.push({ a: cur, b: to, bal, rate }); interest += accrue(bal, rate / 100, cur, to, basis); }

      if (mode === 'emi' && k >= emiFrom && bal > 1e-6) {
        const i = rate / 1200;
        if (hold > 0 && k === emiFrom) {
          // After a break the EMI is worked out on what is owed then, at the rate then.
          emi = emiFor(bal, i, endK - k + 1, 0);
          resetEmi = false; rateMoved = false;
        }
        // Step-up: a new year of instalments.
        if (g > 0 && k > emiFrom && (k - emiFrom) % 12 === 0) emi = round2(emi * (1 + g));
        if (resetEmi) {
          // New EMI on today's balance and rate, over the instalments left (this one included).
          emi = emiFor(bal, i, endK - k + 1, (k - emiFrom) % 12);
          resetEmi = false;
        } else if (rateMoved === 'keep') {
          // Same EMI at the new rate: the number of instalments left changes instead.
          const left = nper(bal, i, emi);
          if (Number.isFinite(left)) endK = Math.min(cap, k + Math.max(1, Math.ceil(left - 1e-6)) - 1);
          else {
            emi = round2(pmt(bal, i, Math.max(1, endK - k + 1)));
            out.warnings.push(`From ${isoDay(from)} the old EMI would not cover the interest, so the EMI was recalculated.`);
          }
        }
        rateMoved = false;
      }

      let principal = 0, added = 0;
      if (holdAdds && k < emiFrom) added = interest; // break: nothing paid
      else if (mode === 'emi' && k >= emiFrom) {
        principal = emi - interest;
        // A stepped EMI below the interest: the rest is added to the loan. (Otherwise the interest is paid in full.)
        if (principal < 0) {
          if (g > 0) {
            added = -principal;
            if (!shortWarned) { out.warnings.push(`The first EMIs don’t cover all the interest, so the loan grows at first (from ${isoDay(due)}).`); shortWarned = true; }
          }
          principal = 0;
        }
      }
      if (k === endK) { added = 0; principal = bal; }
      bal += added;
      if (principal > bal) principal = bal;
      bal -= principal;
      if (Math.abs(bal) < 1e-6) bal = 0;
      const payment = interest - added + principal;
      out.periods.push({
        k, due, from, to, days: to - from + 1, open, interest, added, principal, prepaid, payment,
        balance: bal, rate, openRate, emi: mode === 'emi' && k >= emiFrom ? emi : 0, preEmi: mode === 'emi' && k < emiFrom,
        brk: hold > 0 && k < emiFrom && k >= (broken ? 1 : 0), segs,
      });
      out.totalInterest += interest; out.totalAdded += added; out.totalPrincipal += principal; out.totalPrepaid += prepaid; out.totalPaid += payment;
      from = due; k++;
    }
    // Events dated after the loan was repaid never applied.
    for (; ei < events.length; ei++) { if (events[ei].kind === 'lump') out.ignoredLumps++; else out.ignoredRates++; }
    const emis = out.periods.filter((p) => p.emi);
    out.firstEmi = emis[0]?.emi ?? 0;
    out.emi = mode !== 'emi' ? 0 : hold > 0 || g > 0 ? out.firstEmi : round2(pmt(P0, rate0 / 1200, n));
    out.lastEmi = emis.at(-1)?.emi ?? 0;
    out.emiChanges = [];
    for (let j = 1; j < emis.length; j++) if (Math.abs(emis[j].emi - emis[j - 1].emi) > 0.005) out.emiChanges.push({ due: emis[j].due, emi: emis[j].emi });
    out.endDue = out.periods.length ? out.periods.at(-1).due : s;
    out.dailyInterest = (P0 * rate0 / 100) / yearLen(s, basis);
    let c = 0; for (const p of out.periods) { c += p.interest; p.cumInterest = c; }
    return out;
  }

  /** Outstanding balance of a loan just after the payments due on day d (0 before it starts). */
  function balanceAt(res, d) {
    if (res.error || d < res.start) return 0;
    let b = res.amount;
    for (const p of res.periods) { if (p.due > d) break; b = p.balance; }
    return b;
  }

  /**
   * Several loans paid on the same 1st-of-month grid, summed by due date.
   * p = { basis, loans: [loan, ...] }  (see dailyLoan)
   * Each loan is also run as all interest-only and all principal + interest, for comparison.
   */
  function portfolio(p) {
    const basis = DAY_BASIS[p.basis] ? p.basis : 'act365';
    const loans = (p.loans || []).map((l, idx) => {
      const sel = dailyLoan(l, { basis });
      return {
        idx, name: (l.name || '').trim() || `Loan ${idx + 1}`, input: l,
        selected: sel,
        io: sel.mode === 'io' ? sel : dailyLoan(l, { basis, mode: 'io' }),
        emi: sel.mode === 'emi' ? sel : dailyLoan(l, { basis, mode: 'emi' }),
      };
    });
    const valid = loans.filter((l) => !l.selected.error);

    function aggregate(key) {
      const map = new Map();
      for (const l of valid) {
        for (const pr of l[key].periods) {
          let row = map.get(pr.due);
          if (!row) { row = { due: pr.due, interest: 0, added: 0, principal: 0, prepaid: 0, payment: 0, per: [] }; map.set(pr.due, row); }
          row.interest += pr.interest; row.added += pr.added; row.principal += pr.principal; row.prepaid += pr.prepaid; row.payment += pr.payment;
          row.per[l.idx] = pr;
        }
      }
      const rows = [...map.values()].sort((a, b) => a.due - b.due);
      let ci = 0, cp = 0;
      for (const row of rows) {
        row.balance = valid.reduce((s, l) => s + balanceAt(l[key], row.due), 0);
        row.balances = loans.map((l) => (l.selected.error ? 0 : balanceAt(l[key], row.due)));
        ci += row.interest; cp += row.principal + row.prepaid;
        row.cumInterest = ci; row.cumPrincipal = cp;
        const { y, m } = ymd(row.due - 1);
        row.month = `${y}-${String(m).padStart(2, '0')}`; // calendar month the interest is for
      }
      const tot = (f) => valid.reduce((s, l) => s + l[key][f], 0);
      return {
        rows,
        totalInterest: tot('totalInterest'), totalAdded: tot('totalAdded'), totalPrincipal: tot('totalPrincipal'),
        totalPrepaid: tot('totalPrepaid'), totalPaid: tot('totalPaid'),
        endDue: rows.length ? rows.at(-1).due : null,
      };
    }

    return {
      basis, loans,
      errors: loans.filter((l) => l.selected.error).map((l) => `${l.name}: ${l.selected.error}`),
      totalBorrowed: valid.reduce((s, l) => s + l.selected.amount, 0),
      selected: aggregate('selected'),
      io: aggregate('io'),
      emi: aggregate('emi'),
    };
  }

  /** Day-by-day interest for one calendar month ('YYYY-MM') of a portfolio scenario. */
  function portfolioDays(pf, month, key = 'selected') {
    const [y, m] = month.split('-').map(Number);
    const a = firstOf(y, m), b = firstOf(y, m + 1) - 1;
    const days = [];
    let run = 0;
    for (let d = a; d <= b; d++) {
      const per = pf.loans.map(() => null);
      let tot = 0;
      for (const l of pf.loans) {
        const res = l[key];
        if (res.error) continue;
        for (const pr of res.periods) {
          if (d < pr.from || d > pr.to) continue;
          const seg = pr.segs.find((sg) => d >= sg.a && d <= sg.b);
          if (!seg) break;
          const it = accrue(seg.bal, seg.rate / 100, d, d, pf.basis);
          per[l.idx] = { balance: seg.bal, rate: seg.rate, interest: it };
          tot += it;
          break;
        }
      }
      run += tot;
      days.push({ day: d, per, interest: tot, cumInterest: run });
    }
    return days;
  }

  /* ------------------------------------------------------------------ */
  /* Floating-rate what-if                                               */
  /* ------------------------------------------------------------------ */

  const validRateChange = (c) => Number.isFinite(dayNum(c.date)) && c.rate !== '' && c.rate != null && Number.isFinite(num(c.rate, NaN));

  /**
   * A copy of a loan whose rates move by `delta` percentage points from the day `from` onward
   * (never below 0). Nothing before `from` changes. A loan that starts on or after `from` has its
   * own rate moved, and rate changes already entered for `from` or later move by the same amount,
   * so a planned rise or cut keeps its size. `rateMode` ('emi' | 'tenure'), when given, replaces
   * how the loan responds to a rate change.
   */
  function shiftRates(loan, delta, from, rateMode) {
    const out = { ...loan, rateChanges: (loan.rateChanges || []).map((c) => ({ ...c })) };
    if (rateMode) out.rateMode = rateMode;
    const dd = num(delta), d0 = dayNum(from), s = dayNum(loan.start);
    if (!dd || !Number.isFinite(d0) || !Number.isFinite(s)) return out;
    const move = (r) => Math.round(Math.max(0, num(r) + dd) * 1e6) / 1e6;
    if (d0 <= s) {
      out.rate = move(loan.rate);
      for (const c of out.rateChanges) if (validRateChange(c)) c.rate = move(c.rate);
      return out;
    }
    // The rate in force on `from`: the latest change on or before it, else the loan's own rate.
    const earlier = out.rateChanges.filter((c) => validRateChange(c) && dayNum(c.date) > s && dayNum(c.date) <= d0)
      .sort((a, b) => dayNum(a.date) - dayNum(b.date));
    const now = earlier.length ? num(earlier.at(-1).rate) : num(loan.rate);
    let onDay = false;
    for (const c of out.rateChanges) {
      if (!validRateChange(c) || dayNum(c.date) < d0) continue;
      if (dayNum(c.date) === d0) onDay = true;
      c.rate = move(c.rate);
    }
    if (!onDay) out.rateChanges.push({ date: isoDay(d0), rate: move(now) });
    return out;
  }

  /** Whole months from one due date (a 1st) to another. */
  /** Same day n months later; the last day when that month is shorter. */
  function addMonths(d, n) {
    const { y, m, d: day } = ymd(d);
    const first = firstOf(y, m + n);
    return nextFirst(first) - first >= day ? first + day - 1 : nextFirst(first) - 1;
  }

  function monthsBetween(a, b) { const x = ymd(a), y = ymd(b); return (y.y - x.y) * 12 + (y.m - x.m); }

  /**
   * What happens if floating rates move by `delta` points from `from`.
   * p = { basis, loans }   (see dailyLoan); opt.floating[idx] === false marks a fixed-rate loan,
   * which stays as entered.
   * Each floating loan is worked out both ways a bank can respond:
   *   emi    — the EMI is recalculated and the end date stays,
   *   tenure — the EMI stays and the end date moves (if the EMI no longer covers the interest,
   *            the engine raises it and `emiTooLow` is set).
   * Each way is compared with the loan run under the same rule without the shift, so the
   * difference is only the shift. `pay` is the regular monthly payment (EMI, or interest for an
   * interest-only loan) in the first full month at the new rate.
   */
  function rateShock(p, delta, from, opt = {}) {
    const basis = DAY_BASIS[p.basis] ? p.basis : 'act365';
    const floating = opt.floating || [];
    const d0 = dayNum(from);
    const dd = num(delta);
    // Unshifted runs, shared across calls by rateShockCurve.
    const cache = opt._cache || new Map();
    const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

    function compare(l, idx, mode) {
      const base = once(`${idx}|${mode}`, () => dailyLoan({ ...l, rateMode: mode }, { basis }));
      const shocked = dailyLoan(shiftRates(l, dd, from, mode), { basis });
      const key = base.mode === 'io' ? 'payment' : 'emi';
      // First full month at the new rate: the first regular payment whose days all fall on or after `from`.
      const at = shocked.periods.find((pr) => pr.from >= d0 && !pr.preEmi);
      const before = at && base.periods.find((pr) => pr.due === at.due);
      return {
        base, shocked,
        extraInterest: shocked.totalInterest - base.totalInterest,
        endDue: shocked.endDue, baseEndDue: base.endDue,
        monthsLonger: monthsBetween(base.endDue, shocked.endDue),
        pay: at ? { due: at.due, before: before ? before[key] : 0, after: at[key] } : null,
        emiTooLow: shocked.warnings.length > base.warnings.length,
      };
    }

    // Fixed, already repaid by `from`, or no shift: both ways are the loan as entered.
    function unchanged(res) {
      const key = res.mode === 'io' ? 'payment' : 'emi';
      const at = res.periods.find((pr) => pr.from >= d0 && !pr.preEmi);
      return {
        base: res, shocked: res, extraInterest: 0, endDue: res.endDue, baseEndDue: res.endDue, monthsLonger: 0,
        pay: at ? { due: at.due, before: at[key], after: at[key] } : null, emiTooLow: false,
      };
    }

    const loans = (p.loans || []).map((l, idx) => {
      const asIs = once(`${idx}|asIs`, () => dailyLoan(l, { basis }));
      const r = {
        idx, name: (l.name || '').trim() || `Loan ${idx + 1}`, floating: floating[idx] !== false,
        asIs, error: asIs.error, affected: false, rateFrom: null, rateTo: null,
      };
      if (asIs.error) return r;
      if (r.floating && dd && Number.isFinite(d0)) {
        // The rate in force on `from` as entered (the starting rate if the loan starts later), and what it becomes.
        const seg = asIs.periods.flatMap((pr) => pr.segs).find((sg) => d0 >= sg.a && d0 <= sg.b);
        r.rateFrom = seg ? seg.rate : d0 < asIs.start ? asIs.rate : null;
        if (r.rateFrom != null) r.rateTo = Math.round(Math.max(0, r.rateFrom + dd) * 1e6) / 1e6;
        r.affected = r.rateFrom != null && r.rateTo !== r.rateFrom;
      }
      if (r.affected) {
        r.emi = compare(l, idx, 'emi');
        r.tenure = asIs.mode === 'io' ? r.emi : compare(l, idx, 'tenure');
      } else {
        r.emi = r.tenure = unchanged(asIs);
      }
      return r;
    });

    const valid = loans.filter((l) => !l.error);
    const latest = (f) => (valid.length ? Math.max(...valid.map(f)) : null);
    const total = (mode) => ({
      extraInterest: valid.reduce((s, l) => s + l[mode].extraInterest, 0),
      payChange: valid.reduce((s, l) => s + (l[mode].pay ? l[mode].pay.after - l[mode].pay.before : 0), 0),
      endDue: latest((l) => l[mode].endDue),
      baseEndDue: latest((l) => l[mode].baseEndDue),
      emiTooLow: valid.some((l) => l[mode].emiTooLow),
    });
    return {
      basis, delta: dd, from: d0, loans,
      affected: valid.filter((l) => l.affected).length,
      emi: total('emi'), tenure: total('tenure'),
    };
  }

  /** rateShock for several shifts of the same loans (e.g. for a chart); the unshifted loans are run once. */
  function rateShockCurve(p, deltas, from, opt = {}) {
    const _cache = new Map();
    return deltas.map((d) => rateShock(p, d, from, { ...opt, _cache }));
  }

  /* ------------------------------------------------------------------ */
  /* Switching lender (refinance / balance transfer)                     */
  /* ------------------------------------------------------------------ */

  /**
   * Move a loan to a new lender and compare with staying.
   * o = {
   *   date: 'YYYY-MM-DD'   switch on the first payment date (a 1st) on or after this day,
   *   rate: new % p.a.,
   *   months: instalments on the new loan (blank: the ones left, so the end date stays),
   *   feePct: new lender's processing fee, % of the amount moved (including tax),
   *   foreclosePct: old lender's foreclosure charge, % of the amount moved,
   *   other: other one-off costs (legal, valuation, stamp duty…),
   *   basis
   * }
   * The new loan takes over what is owed after that day's payment, with the same repayment
   * option and the loan's own prepayments from that day on; rate changes entered for the old
   * loan don't carry over. Costs are paid up front. The saving is the interest from the switch
   * date if you stay, minus the new loan's interest and the costs.
   */
  function refinance(loan, o = {}) {
    const basis = DAY_BASIS[o.basis] ? o.basis : 'act365';
    const stay = dailyLoan(loan, { basis });
    if (stay.error) return { error: stay.error };
    const pick = dayNum(o.date);
    if (!Number.isFinite(pick)) return { error: 'Choose the date to switch.' };
    const d0 = ymd(pick).d === 1 ? pick : nextFirst(pick);
    if (d0 <= stay.start) return { error: 'Choose a date after the loan starts.' };
    const B = balanceAt(stay, d0);
    const left = stay.periods.filter((p) => p.due > d0);
    if (!(B > 0.005) || !left.length) return { error: 'This loan is already repaid by then.' };
    const rate = num(o.rate, NaN);
    if (!Number.isFinite(rate) || rate < 0) return { error: 'Enter the new lender’s rate.' };
    const n = Math.round(num(o.months)) > 0 ? Math.round(num(o.months)) : left.length;

    const costs = {
      fee: (B * Math.max(0, num(o.feePct))) / 100,
      foreclose: (B * Math.max(0, num(o.foreclosePct))) / 100,
      other: Math.max(0, num(o.other)),
    };
    costs.total = costs.fee + costs.foreclose + costs.other;

    const input = {
      ...loan, amount: B, months: n, start: isoDay(d0), rateChanges: [], stepPct: 0, holdMonths: 0, // a plain loan from the new lender
      lumps: (loan.lumps || []).filter((l) => dayNum(l.date) >= d0),
    };
    const run = (r) => dailyLoan({ ...input, rate: r }, { basis });
    const stayInterest = left.reduce((t, p) => t + p.interest, 0);
    const savingOf = (res) => stayInterest - res.totalInterest - costs.total;
    const move = run(rate);
    if (move.error) return { error: move.error };
    const saving = savingOf(move);

    // Running saving after costs, payment by payment. It pays back on the payment after which it
    // stays at or above zero (a longer term can save early and lose it again later).
    const sI = new Map(left.map((p) => [p.due, p.interest]));
    const mI = new Map(move.periods.map((p) => [p.due, p.interest]));
    const dues = [...new Set([...sI.keys(), ...mI.keys()])].sort((a, b) => a - b);
    let cum = -costs.total;
    const timeline = dues.map((due) => { cum += (sI.get(due) || 0) - (mI.get(due) || 0); return { due, saving: cum }; });
    let breakEven = null;
    if (costs.total > 0 && saving >= 0) {
      const lastBelow = timeline.findLastIndex((t) => t.saving < 0);
      const at = timeline[lastBelow + 1];
      if (at) breakEven = { due: at.due, months: monthsBetween(d0, at.due) };
    }

    // The highest new rate at which switching still saves anything. The saving falls almost in a
    // straight line as the rate rises, so false position (Illinois) finds it in a few runs.
    let breakEvenRate = null;
    const f = (r) => savingOf(run(r));
    let lo = 0, flo = f(0);
    if (flo > 0) {
      let hi = Math.max(rate, 1) * 2, fhi = f(hi);
      while (fhi > 0 && hi < 100) { lo = hi; flo = fhi; hi *= 2; fhi = f(hi); }
      if (fhi <= 0) {
        let side = 0, m = lo;
        for (let k = 0; k < 50 && hi - lo > 1e-7; k++) {
          m = (lo * fhi - hi * flo) / (fhi - flo);
          const fm = f(m);
          if (Math.abs(fm) < 0.005) break;
          if (fm < 0) { hi = m; fhi = fm; if (side === -1) flo /= 2; side = -1; }
          else { lo = m; flo = fm; if (side === 1) fhi /= 2; side = 1; }
        }
        breakEvenRate = m;
      }
    }
    // With a different term, part of the saving is from repaying sooner (or later), not the rate.
    const sameTerm = n === left.length ? saving : savingOf(dailyLoan({ ...input, rate, months: left.length }, { basis }));

    const key = stay.mode === 'io' ? 'payment' : 'emi';
    const seg = stay.periods.flatMap((p) => p.segs).find((sg) => d0 >= sg.a && d0 <= sg.b);
    return {
      d0, snapped: d0 !== pick, balance: B, rateNow: seg ? seg.rate : stay.rate, rate, months: n, monthsLeft: left.length, costs,
      stay: { res: stay, pay: (left.find((p) => !p.preEmi) || left[0])[key], interest: stayInterest, endDue: stay.endDue },
      move: { res: move, pay: move.periods[0][key], interest: move.totalInterest, endDue: move.endDue, input },
      saving, savingSameTerm: sameTerm, breakEven, breakEvenRate, timeline,
    };
  }

  /* ------------------------------------------------------------------ */
  /* Goal planner: the Savings calculator in reverse                     */
  /* ------------------------------------------------------------------ */

  /**
   * The monthly saving that reaches a target by a date.
   * p = {
   *   target (in today's money), date, from (dates as yyyy-mm-dd or day numbers),
   *   initial (already saved), rate (annual %, compounded monthly),
   *   inflation (annual %, raises the target), stepPct (the saving rises this % each year)
   * }
   * Savings are made monthly, the first a month after `from`; part of a month at the end is not counted.
   * Returns { error: 'target' | 'date' | 'far' | 'rate' } when there is nothing to work out.
   */
  function goal(p) {
    const day = (v) => (typeof v === 'number' ? v : dayNum(v));
    const target = num(p.target), from = day(p.from), date = day(p.date);
    if (!(target > 0)) return { error: 'target' };
    if (!Number.isFinite(from) || !Number.isFinite(date)) return { error: 'date' };
    let months = monthsBetween(from, date);
    if (addMonths(from, months) > date) months--;
    if (months < 1) return { error: 'date' };
    if (months > 1200) return { error: 'far' };

    const initial = Math.max(0, num(p.initial));
    const rate = Math.max(-100, num(p.rate));
    const inflation = Math.max(0, num(p.inflation));
    const stepPct = Math.max(0, num(p.stepPct));
    const base = {
      initial, rate, inflation, years: 0, months, compoundFreq: 'monthly',
      contribFreq: 'monthly', contribChangeType: 'percent', contribChangeValue: stepPct,
    };
    const run = (contribution) => compound({ ...base, contribution });

    // The end balance is a straight line in the monthly saving, so two runs give the exact answer.
    const alone = run(0).futureValue;
    const perUnit = run(1).futureValue - alone;
    const growth = Math.pow(1 + inflation / 100, months / 12);
    const needFor = (amount) => Math.max(0, (amount - alone) / perUnit);
    const goalAmount = target * growth;
    const monthly = needFor(goalAmount);
    if (![goalAmount, alone, perUnit, monthly].every(Number.isFinite)) return { error: 'rate' };

    const plan = run(monthly);
    const inTodaysMoney = (t, v) => v / Math.pow(1 + inflation / 100, t);
    for (const r of [...plan.months, ...plan.years]) {
      r.date = addMonths(from, Math.round(r.t * 12));
      r.real = inTodaysMoney(r.t, r.balance);
      r.goal = target * Math.pow(1 + inflation / 100, r.t);
    }
    return {
      monthly, months, target, goalAmount, initial, inflation, stepPct,
      reached: alone >= goalAmount,
      alone,                                    // what is already saved grows to this
      monthlyNoInflation: needFor(target),
      monthlyLast: monthly * Math.pow(1 + stepPct / 100, Math.floor((months - 1) / 12)),
      saved: plan.totalDeposits - initial,
      interest: plan.totalInterest,
      futureValue: plan.futureValue,
      plan,
    };
  }

  /* ------------------------------------------------------------------ */
  /* SIP / mutual fund returns, as a range                               */
  /* ------------------------------------------------------------------ */

  /**
   * What a monthly investment could grow to at three yearly returns.
   * p = { monthly, stepPct (the monthly amount rises this % each year), initial, years, low, mid, high, inflation }
   * Returns are what a fund reports: 12 means 100 becomes 112 after a year. The first investment is made today,
   * then one a month. The three returns are put in order, so low <= mid <= high.
   * Returns { error: 'amount' | 'years' | 'rate' } when there is nothing to work out.
   */
  function sip(p) {
    const years = num(p.years), monthly = Math.max(0, num(p.monthly)), initial = Math.max(0, num(p.initial));
    if (!(monthly > 0 || initial > 0)) return { error: 'amount' };
    if (!(years * 12 >= 1) || years > 100) return { error: 'years' };
    const given = [p.low, p.mid, p.high].map((v) => Math.max(-100, num(v)));
    const rates = [...given].sort((a, b) => a - b);
    const run = (rate) => compound({
      initial, years, months: 0, inflation: p.inflation,
      rate: 1200 * (Math.pow(1 + rate / 100, 1 / 12) - 1), compoundFreq: 'monthly', // the monthly rate that makes `rate` in a year
      contribution: monthly, contribFreq: 'monthly', contribTiming: 'start',
      contribChangeType: 'percent', contribChangeValue: Math.max(0, num(p.stepPct)),
    });
    const cases = rates.map(run);
    if (cases.some((c) => !Number.isFinite(c.futureValue))) return { error: 'rate' };
    const outcome = (c, i) => ({ rate: rates[i], value: c.futureValue, gain: c.totalInterest, today: c.today && { value: c.today.futureValue, gain: c.today.totalInterest } });
    const merge = (key) => cases[0][key].map((r, i) => {
      const [l, m, h] = cases.map((c) => c[key][i]);
      return { period: r.period, t: r.t, partial: r.partial, deposits: r.deposits, invested: r.cumNet, low: l.balance, mid: m.balance, high: h.balance,
        today: r.today && { deposits: r.today.deposits, invested: r.today.cumNet, low: l.today.balance, mid: m.today.balance, high: h.today.balance } };
    });
    const [low, mid, high] = cases.map(outcome);
    return {
      low, mid, high, years, monthly, initial,
      reordered: given.some((v, i) => v !== rates[i]),
      invested: cases[0].totalDeposits, investedToday: cases[0].today ? cases[0].today.totalDeposits : null,
      monthlyLast: monthly * Math.pow(1 + Math.max(0, num(p.stepPct)) / 100, Math.ceil(years - 1e-9) - 1),
      rows: { years: merge('years'), months: merge('months') },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Retirement: living off savings (a systematic withdrawal plan)       */
  /* ------------------------------------------------------------------ */

  const RETIRE_MAX = 1200; // months followed: 100 years
  const monthlyRate = (yearly) => Math.pow(1 + Math.max(-100, yearly) / 100, 1 / 12) - 1;

  /**
   * Month by month: money goes in for `investMonths`, then comes out until it is gone.
   * p = { start, invest, investMonths, withdraw (the first one), rate, inflation, shock, months }
   * Money moves at the start of a month and the return is added at its end. Withdrawals rise by `inflation` %
   * each year. `shock` replaces the return in the first year of withdrawals with a fall of that %.
   * Unlike compound(), it stops at zero. lasts: withdrawals paid in full, or null if it never ran out.
   */
  function drawdown(p) {
    const i = monthlyRate(p.rate), bad = p.shock ? monthlyRate(-p.shock) : i;
    const rows = [];
    let bal = p.start, lasts = null, realBal = p.start;
    for (let k = 0; k < p.months; k++) {
      const j = k - p.investMonths; // months into retirement
      const put = j < 0 ? p.invest : 0;
      const want = j < 0 ? 0 : p.withdraw * Math.pow(1 + p.inflation / 100, Math.floor(j / 12));
      const got = Math.min(bal, want);
      if (lasts === null && got < want * (1 - 1e-7)) lasts = j;
      const left = bal + put - got;
      const interest = left * (j >= 0 && j < 12 ? bad : i);
      bal = Math.max(0, left + interest);
      if (bal < want * 1e-7) bal = 0; // rounding dust after the last withdrawal
      const at = priceLevel(p.inflation, k / 12), b = bal / priceLevel(p.inflation, (k + 1) / 12);
      rows.push({
        period: k + 1, t: (k + 1) / 12, invested: put, withdrawn: got, interest, balance: bal,
        today: { invested: put / at, withdrawn: got / at, interest: b - realBal - put / at + got / at, balance: b },
      });
      realBal = b;
    }
    return { rows, lasts };
  }

  /** What `months` of withdrawals starting at 1 a month cost up front, at a yearly return. */
  function drawdownCost(months, rate, inflation, shock) {
    const i = monthlyRate(rate), bad = shock ? monthlyRate(-shock) : i;
    let cost = 0, growth = 1;
    for (let k = 0; k < months; k++) {
      cost += Math.pow(1 + inflation / 100, Math.floor(k / 12)) / growth;
      growth *= 1 + (k < 12 ? bad : i);
    }
    return cost;
  }

  /**
   * Retirement planning at three yearly returns.
   * p.ask: 'last'   how long `corpus` pays `spend` a month
   *        'income' what `corpus` can pay each month for `years`
   *        'need'   what is needed to spend `spend` a month (today's prices) for `years`, starting in `stopIn` years,
   *                 and what to invest each month until then, with `saved` put by already
   * Also: low, mid, high (yearly returns, put in order), inflation, shock (% fall in the first year of withdrawals).
   * Each case has rows (months) and value: months it lasts (null = over 100 years), the monthly amount, or the total needed.
   * Returns { error: 'corpus' | 'spend' | 'years' | 'stop' | 'rate' } when there is nothing to work out.
   */
  function retire(p) {
    const ask = ['income', 'need'].includes(p.ask) ? p.ask : 'last';
    const corpus = num(p.corpus), spend = num(p.spend), saved = Math.max(0, num(p.saved));
    const inflation = clamp(num(p.inflation), 0, 100), shock = clamp(num(p.shock), 0, 100);
    const months = Math.round(num(p.years) * 12), stop = ask === 'need' ? Math.round(num(p.stopIn) * 12) : 0;
    if (ask !== 'need' && !(corpus > 0)) return { error: 'corpus' };
    if (ask !== 'income' && !(spend > 0)) return { error: 'spend' };
    if (ask !== 'last' && !(months >= 1 && months <= RETIRE_MAX)) return { error: 'years' };
    if (!(stop >= 0 && stop <= RETIRE_MAX)) return { error: 'stop' };
    const given = [p.low, p.mid, p.high].map((v) => Math.max(-100, num(v)));
    const rates = [...given].sort((a, b) => a - b);
    const first = ask === 'need' ? spend * priceLevel(inflation, stop / 12) : spend; // the first withdrawal

    function solve(rate, fall) {
      if (ask === 'last') {
        const run = drawdown({ start: corpus, invest: 0, investMonths: 0, withdraw: spend, rate, inflation, shock: fall, months: RETIRE_MAX });
        return { rate, value: run.lasts, withdraw: spend, ...run };
      }
      const cost = drawdownCost(months, rate, inflation, fall);
      if (ask === 'income') {
        const withdraw = corpus / cost;
        return { rate, value: withdraw, withdraw, ...drawdown({ start: corpus, invest: 0, investMonths: 0, withdraw, rate, inflation, shock: fall, months }) };
      }
      const value = first * cost, i = monthlyRate(rate);
      const grown = saved * Math.pow(1 + i, stop);
      let perUnit = 0;
      for (let k = 1; k <= stop; k++) perUnit += Math.pow(1 + i, k);
      const invest = stop ? Math.max(0, value - grown) / perUnit : 0;
      return {
        rate, value, withdraw: first, invest, reached: grown >= value, gap: Math.max(0, value - grown), valueToday: value / priceLevel(inflation, stop / 12),
        ...drawdown({ start: stop ? saved : Math.max(saved, value), invest, investMonths: stop, withdraw: first, rate, inflation, shock: fall, months: stop + months }),
      };
    }
    const cases = rates.map((r) => solve(r, shock));
    const fine = (c) => (c.value === null || Number.isFinite(c.value)) && Number.isFinite(c.invest ?? 0) && c.rows.every((r) => Number.isFinite(r.balance));
    if (!Number.isFinite(first) || !cases.every(fine)) return { error: 'rate' };
    const [low, mid, high] = cases;
    return { ask, low, mid, high, corpus, spend, saved, first, months, stop, inflation, shock, reordered: given.some((v, i) => v !== rates[i]), solve };
  }

  /** Rows of drawdown() added up by year, up to `months`. */
  function drawdownYears(rows, months = rows.length) {
    const out = [], add = (a, b) => { for (const k of ['invested', 'withdrawn', 'interest']) a[k] += b[k]; a.balance = b.balance; };
    rows.slice(0, months).forEach((r, k) => {
      if (k % 12 === 0) out.push({ period: k / 12 + 1, t: r.t, partial: true, invested: 0, withdrawn: 0, interest: 0, balance: 0, today: { invested: 0, withdrawn: 0, interest: 0, balance: 0 } });
      const y = out.at(-1);
      add(y, r); add(y.today, r.today); y.t = r.t; y.partial = k % 12 !== 11;
    });
    return out;
  }

  const api = {
    FREQ, FREQ_LABEL, LOAN_FREQ, DAY_BASIS, compound, solveLoan, loanSchedule, simple, pmt, pv, nper, num,
    dayNum, isoDay, ymd, firstOf, nextFirst, daysInMonth, dailyLoan, balanceAt, portfolio, portfolioDays, steppedPmt,
    shiftRates, rateShock, rateShockCurve, monthsBetween, refinance, addMonths, goal, sip, retire, drawdown, drawdownYears,
    priceLevel, priceLevelOn, sideToday, interestToday, scheduleToday,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
