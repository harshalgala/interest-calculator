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

      const flowIn = Math.max(e.contrib, 0) + e.lumpIn;
      const flowOut = Math.max(-e.contrib, 0) + e.lumpOut;
      const net = flowIn - flowOut;
      if (net !== 0 || flowIn) {
        if (mode === 'compound') B += net; else P += net;
        agg.dep += flowIn; agg.wd += flowOut;
        totIn += flowIn; totOut += flowOut;
      }

      if (e.month) {
        months.push({
          period: e.month, t: e.t,
          deposits: agg.dep, withdrawals: agg.wd, interest: agg.int,
          balance: bal(),
        });
        agg = { dep: 0, wd: 0, int: 0 };
      }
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
    const compoundMonthly = P * Math.pow(1 + r / 12, 12 * t);
    return {
      principal: P, interest, maturity: P + interest, termYears: t,
      perYear: P * r, perMonth: (P * r) / 12, perDay: (P * r) / 365,
      compoundMonthly, years,
    };
  }

  const api = { FREQ, FREQ_LABEL, LOAN_FREQ, compound, solveLoan, loanSchedule, simple, pmt, pv, nper, num };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
