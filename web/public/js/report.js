/*
 * One-page summary of the loans and the plan, as a PDF — no DOM access and no library.
 * draw() paints the page on a canvas, which is also the preview. pdf() wraps that picture in a PDF
 * file. A picture, because PDF's built-in fonts have no ₹, Gujarati or Hindi. The words are added
 * again as invisible text, so they can still be searched, copied and read aloud.
 * Every amount and date arrives already formatted by app.js.
 * Works in the browser (window.Report) and in Node (module.exports) for testing.
 */
(function (root) {
  'use strict';

  const PAPER = { a4: [595.28, 841.89], letter: [612, 792] }; // points
  // The page is always light, whatever the app's theme. The series match the light theme in styles.css.
  const SERIES = { '--v1': '#257de0', '--v2': '#f47230', '--v3': '#00b894', '--v4': '#f2a600', '--v5': '#ee7fac', '--v6': '#008a17', '--v7': '#6a4ce2', '--v8': '#ec4647', '--v-other': '#8a8f8c' };
  const INK = '#17201d', MUTED = '#5c6661', LINE = '#e2ded5', BRAND = '#0d5c4b', SOFT = '#e8f4ef', POS = '#18815f', PALE = '#d3f3e7';
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';
  const M = 36; // margin
  const DAY = 86400000;

  /** Round steps for an axis from 0 to `max`, at most `n` of them. */
  function ticks(max, n = 4) {
    if (!(max > 0)) return [0];
    const raw = max / n, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= raw - 1e-9);
    const out = [0];
    while (out.at(-1) < max - 1e-6) out.push(out.length * step);
    return out;
  }
  /** Marks along the time axis: 1 January every few years, or the 1st of a month on a short plan. */
  function timeTicks(a, b, n = 8) {
    const at = (y, m) => Math.round(Date.UTC(y, m, 1) / DAY);
    const A = new Date(a * DAY), months = (b - a) / 30.44, out = [];
    const step = [1, 2, 3, 6, 12, 24, 60, 120, 240].find((s) => months / s <= n) || 600;
    const from = step >= 12 ? Math.ceil(A.getUTCFullYear() / (step / 12)) * step : Math.ceil((A.getUTCFullYear() * 12 + A.getUTCMonth()) / step) * step;
    for (let k = from; ; k += step) { // k: months since year 0
      const d = at(Math.floor(k / 12), k % 12);
      if (d > b) break;
      if (d >= a) out.push(d);
    }
    return { days: out, years: step >= 12 };
  }

  /** Paint one version of the page with this many loans and steps. Returns where the fixed parts end, and its text. */
  function paint(ctx, d, [W, H], nLoans, nSteps) {
    const text = [], R = W - M, IN = W - 2 * M;
    const font = (size, weight = 400) => { ctx.font = `${weight} ${size}px ${FONT}`; };
    const width = (s) => ctx.measureText(s).width;
    /** One line of text: shrinks a little to fit `max`, then is cut with "…". */
    function T(s, x, y, { size = 9, weight = 400, color = INK, align = 'left', max = Infinity, min = size * 0.75 } = {}) {
      s = String(s);
      font(size, weight);
      let w = width(s);
      if (w > max) { size = Math.max(min, size * max / w * 0.995); font(size, weight); w = width(s); }
      if (w > max) {
        const chars = [...s];
        while (chars.length > 1 && width(`${chars.join('').trimEnd()}…`) > max) chars.pop();
        s = `${chars.join('').trimEnd()}…`; w = width(s);
      }
      const left = align === 'right' ? x - w : x;
      ctx.fillStyle = color; ctx.fillText(s, left, y);
      if (s.trim()) text.push({ s, x: left, y, w, size });
      return w;
    }
    /** Text with bold parts, wrapped to `max`. Returns the number of lines. */
    function rich(runs, x, y, { size = 8.5, max, lead = 11.5, lines = 3, color = INK }) {
      const words = runs.flatMap(([s, b]) => (s.match(/\s+|\S+/g) || []).map((t) => ({ t, b })));
      const all = [[]];
      let at = 0;
      const put = (w) => { all.at(-1).push(w); at += w.w; };
      // Pieces that touch ("₹5" + ".") stay together.
      for (let i = 0; i < words.length; i++) {
        const group = [words[i]];
        while (/\S/.test(words[i].t) && words[i + 1] && /\S/.test(words[i + 1].t)) group.push(words[++i]);
        for (const w of group) { font(size, w.b ? 700 : 400); w.w = width(w.t); }
        const total = group.reduce((t, w) => t + w.w, 0);
        if (at + total > max && at > 0) { all.push([]); at = 0; if (!group[0].t.trim()) continue; }
        if (total > max) { // one very long word: cut it across lines
          for (const w of group) for (const ch of w.t) { font(size, w.b ? 700 : 400); const cw = width(ch); if (at + cw > max) { all.push([]); at = 0; } put({ t: ch, b: w.b, w: cw }); }
        } else group.forEach(put);
      }
      const shown = all.filter((l) => l.length).slice(0, lines);
      if (all.length > shown.length) shown.at(-1).push({ t: '…', b: false, w: 0 });
      shown.forEach((line, i) => {
        // Join neighbours of the same weight, so the text layer holds phrases, not single words.
        const parts = [];
        for (const w of line) { const p = parts.at(-1); if (p && p.b === w.b) p.t += w.t; else parts.push({ t: w.t, b: w.b }); }
        let px = x;
        for (const p of parts) px += T(p.t, px, y + i * lead, { size, weight: p.b ? 700 : 400, color });
      });
      return shown.length;
    }
    const box = (x, y, w, h, r, fill, stroke) => {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.75; ctx.stroke(); }
    };
    const rule = (y, x1 = M, x2 = R, color = LINE) => { ctx.strokeStyle = color; ctx.lineWidth = 0.75; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); };
    const tag = (s, x, y) => { font(7, 700); const w = width(s) + 9; box(x, y - 7.5, w, 10.5, 5.2, '#fdeccb'); T(s, x + 4.5, y, { size: 7, weight: 700, color: '#7a4b00' }); };

    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';

    // Header: the app's mark (icons/icon.svg), the title, who it is for and when.
    ctx.fillStyle = BRAND; ctx.fillRect(0, 0, W, 70);
    ctx.save(); ctx.translate(M, 17); ctx.scale(36 / 512, 36 / 512);
    box(0, 0, 512, 512, 112, 'rgba(255,255,255,.14)');
    box(104, 300, 64, 108, 14, '#7fd3b6'); box(200, 244, 64, 164, 14, '#a8e4cf'); box(296, 172, 64, 236, 14, PALE);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(108, 250); ctx.bezierCurveTo(200, 236, 300, 170, 404, 96); ctx.moveTo(352, 92); ctx.lineTo(410, 92); ctx.lineTo(410, 150); ctx.stroke();
    ctx.restore(); ctx.lineCap = 'butt';
    const rightW = 170;
    T(d.title, M + 48, 34, { size: 18, weight: 700, color: '#fff', max: IN - 48 - rightW });
    T(d.app, M + 48, 49, { size: 9, color: PALE, max: IN - 48 - rightW });
    if (d.name) T(d.name, R, 34, { size: 11, weight: 600, color: '#fff', align: 'right', max: rightW - 10 });
    T(d.date, R, d.name ? 49 : 42, { size: 9, color: PALE, align: 'right', max: rightW - 10 });
    let y = 84;

    // Key figures
    const gap = 8, fw = (IN - gap * (d.facts.length - 1)) / d.facts.length;
    d.facts.forEach((f, i) => {
      const x = M + i * (fw + gap);
      box(x, y, fw, 52, 6, i ? null : SOFT, i ? LINE : SOFT);
      T(f.label, x + 9, y + 14, { size: 7.5, color: MUTED, max: fw - 18 });
      T(f.value, x + 9, y + 31, { size: 14, weight: 700, color: i ? INK : BRAND, max: fw - 18, min: 6 });
      T(f.sub, x + 9, y + 43, { size: 7.5, color: MUTED, max: fw - 18 });
    });
    y += 72;

    // Loans
    const head = (s, example) => { const w = T(s, M, y, { size: 12, weight: 700 }); if (example) tag('Example numbers', M + w + 8, y - 0.5); };
    head(d.loans.length === 1 ? 'The loan' : 'The loans', d.example);
    y += 16;
    const cols = [0.29, 0.155, 0.075, 0.165, 0.165, 0.15].map((c) => c * IN), edge = [];
    cols.reduce((x, w, i) => (edge[i] = x + w), M); // right edge of each column
    const cells = (list, base, o) => list.forEach((c, i) => T(c, edge[i + 1], base, { align: 'right', max: cols[i + 1] - 7, min: 5.5, ...o }));
    T('Loan', M, y, { size: 7.5, weight: 600, color: MUTED });
    cells(['Borrowed', 'Rate now', 'Owed today', 'Next payment', 'Paid off on'], y, { size: 7.5, weight: 600, color: MUTED });
    y += 5; rule(y);
    for (const l of d.loans.slice(0, nLoans)) {
      box(M, y + 6.5, 7, 7, 2, l.color);
      T(l.name, M + 12, y + 13, { size: 9, weight: 600, max: cols[0] - 18, min: 8 });
      T(l.how, M + 12, y + 22.5, { size: 7, color: MUTED, max: cols[0] - 18, min: 5.5 });
      cells(l.cells, y + 13, { size: 8.5 });
      y += 27; rule(y);
    }
    const hidden = d.loans.length - nLoans;
    if (hidden > 0) { T(`and ${hidden} more loan${hidden === 1 ? '' : 's'}, included in the total`, M + 12, y + 12, { size: 8, color: MUTED }); y += 17; rule(y); }
    if (d.total) { T('Total', M + 12, y + 13, { size: 9, weight: 700 }); cells(d.total, y + 13, { size: 8.5, weight: 700 }); y += 18; }
    if (d.loansNote) { T(d.loansNote, M, y + 11, { size: 7.5, color: MUTED, max: IN }); y += 12; }
    y += 24;

    // The plan: the result beside "without" and "with", then what to do.
    const P = d.plan;
    if (P) {
      head('The plan', P.example && !d.example);
      y += 9;
      const h = Math.max(50, 22 + P.compare.length * 13), left = IN * 0.42, x2 = M + left + 14;
      box(M, y, IN, h, 6, SOFT);
      const mid = y + h / 2;
      T(P.headline, M + 12, mid + 1, { size: 15, weight: 700, color: BRAND, max: left - 18, min: 8 });
      T(P.sub, M + 12, mid + 14, { size: 8, color: MUTED, max: left - 18, min: 6 });
      const cw = (R - 12 - x2) / 3, c1 = R - 12 - cw, c2 = R - 12;
      T('Without the plan', c1, y + 14, { size: 7.5, weight: 600, color: MUTED, align: 'right', max: cw - 6 });
      T('With the plan', c2, y + 14, { size: 7.5, weight: 600, color: BRAND, align: 'right', max: cw - 6 });
      P.compare.forEach(([label, a, b], i) => {
        const base = y + 28 + i * 13;
        T(label, x2, base, { size: 8, color: MUTED, max: cw - 4, min: 6 });
        T(a, c1, base, { size: 8.5, align: 'right', max: cw - 6, min: 5.5 });
        T(b, c2, base, { size: 8.5, weight: 700, align: 'right', max: cw - 6, min: 5.5 });
      });
      y += h + 16;
      const whenW = 74;
      for (const s of P.steps.slice(0, nSteps)) {
        const top = y - 8;
        T(s.when, M + 9, y, { size: 8, weight: 700, color: MUTED, max: whenW - 8, min: 6 });
        let n = rich(s.runs, M + 9 + whenW, y, { max: IN - whenW - 9 });
        if (s.save) { T(s.save, M + 9 + whenW, y + n * 11.5, { size: 7.5, weight: 600, color: POS, max: IN - whenW - 9 }); n++; }
        box(M, top, 2.5, n * 11.5 - 1, 1.2, s.keep ? SERIES['--v1'] : SERIES['--v3']);
        y += n * 11.5 + 5;
      }
      const left2 = P.steps.length - nSteps;
      if (left2 > 0) { T(`and ${left2} more step${left2 === 1 ? '' : 's'} in the app`, M + 9 + whenW, y, { size: 8, color: MUTED }); y += 13; }
      y += 11;
    }

    // What is owed over time, in the space that is left above the footer.
    const foot = H - 44, need = y + 100;
    const c = d.chart;
    if (c && need <= foot) {
      head('What you owe over time');
      if (c.series.length > 1) {
        let x = R;
        for (const s of [...c.series].reverse()) {
          font(8); x -= width(s.name); T(s.name, x, y, { size: 8, color: MUTED });
          ctx.strokeStyle = SERIES[s.color]; ctx.lineWidth = 2; ctx.setLineDash(s.dash ? [4, 3] : []);
          ctx.beginPath(); ctx.moveTo(x - 20, y - 3); ctx.lineTo(x - 5, y - 3); ctx.stroke(); ctx.setLineDash([]);
          x -= 34;
        }
      }
      const top = y + 14, bottom = Math.min(foot - 26, top + (P ? 210 : 320));
      const marks = ticks(Math.max(...c.series.flatMap((s) => s.values)), bottom - top > 110 ? 4 : 2), max = marks.at(-1) || 1;
      font(7.5);
      const x0 = M + Math.max(...marks.map((v) => width(c.money(v)))) + 7;
      const a = c.days[0], b = Math.max(c.days.at(-1), a + 1);
      const X = (day) => x0 + (day - a) / (b - a) * (R - x0), Y = (v) => bottom - v / max * (bottom - top);
      for (const v of marks) { rule(Y(v), x0, R); T(c.money(v), x0 - 6, Y(v) + 2.5, { size: 7.5, color: MUTED, align: 'right' }); }
      const tt = timeTicks(a, b);
      let free = x0 - 8;
      for (const day of tt.days) {
        const s = tt.years ? String(new Date(day * DAY).getUTCFullYear()) : c.month(day);
        font(7.5); const w = width(s), x = Math.min(R - w, Math.max(x0, X(day) - w / 2));
        if (x < free + 8) continue;
        T(s, x, bottom + 12, { size: 7.5, color: MUTED }); free = x + w;
      }
      ctx.save(); ctx.beginPath(); ctx.rect(x0, top - 3, R - x0, bottom - top + 6); ctx.clip();
      for (const s of c.series) {
        const path = () => { ctx.beginPath(); s.values.forEach((v, i) => (i ? ctx.lineTo(X(c.days[i]), Y(v)) : ctx.moveTo(X(c.days[i]), Y(v)))); };
        if (!s.dash) { path(); ctx.lineTo(X(c.days[s.values.length - 1]), bottom); ctx.lineTo(X(a), bottom); ctx.closePath(); ctx.globalAlpha = 0.14; ctx.fillStyle = SERIES[s.color]; ctx.fill(); ctx.globalAlpha = 1; }
        path(); ctx.strokeStyle = SERIES[s.color]; ctx.lineWidth = 1.8; ctx.setLineDash(s.dash ? [5, 3.5] : []); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Footer
    rule(foot);
    T(d.disclaimer, M, foot + 13, { size: 7.5, color: MUTED, max: IN, min: 6 });
    const lx = M + T('Made with ', M, foot + 25, { size: 7.5, color: MUTED });
    const lw = T(d.url.replace(/^https?:\/\/|\/$/g, ''), lx, foot + 25, { size: 7.5, weight: 600, color: BRAND, max: R - lx });
    return { fits: need <= foot, text, link: { url: d.url, x: lx, y: foot + 17, w: lw, h: 11 } };
  }

  /** Paint the page, leaving out the last steps and loans until everything fits on one page. */
  function draw(ctx, d, size = PAPER.a4) {
    let loans = d.loans.length, steps = d.plan ? d.plan.steps.length : 0;
    for (;;) {
      const page = paint(ctx, d, size, loans, steps);
      if (page.fits) return { ...page, loans, steps };
      if (steps > 4) steps--;
      else if (loans > 6) loans--;
      else if (steps > 2) steps--;
      else if (loans > 1) loans--;
      else return { ...page, loans, steps };
    }
  }

  /* ------------------------------ The PDF file ------------------------------ */
  const hex = (n, len) => n.toString(16).toUpperCase().padStart(len, '0');
  const utf16 = (s) => [...Array(s.length).keys()].map((i) => hex(s.charCodeAt(i), 4)).join('');
  const n2 = (v) => String(Math.round(v * 100) / 100);

  /**
   * One page holding a JPEG, with its text invisible on top and one link.
   * jpeg: bytes; px: [width, height] of the picture; size: [width, height] of the page in points.
   */
  function pdf({ jpeg, px, size: [W, H], text, link, title }) {
    // Each character used gets a code in a font of empty glyphs, with a table saying what it means.
    const codes = new Map();
    const codeOf = (ch) => { if (!codes.has(ch)) { if (codes.size > 253) return 0; codes.set(ch, codes.size + 1); } return codes.get(ch); };
    const words = text.map(({ s, x, y, w, size }) => {
      const list = [...s].map(codeOf);
      return `/F ${n2(size)} Tf ${n2(w / (list.length * 0.5 * size) * 100)} Tz 1 0 0 1 ${n2(x)} ${n2(H - y)} Tm <${list.map((c) => hex(c, 2)).join('')}> Tj`;
    });
    const last = Math.max(1, codes.size), pairs = [...codes].map(([ch, c]) => `<${hex(c, 2)}> <${utf16(ch)}>`);
    const blocks = [];
    for (let i = 0; i < pairs.length; i += 100) { const p = pairs.slice(i, i + 100); blocks.push(`${p.length} beginbfchar\n${p.join('\n')}\nendbfchar`); }
    const cmap = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Words def /CMapType 2 def
1 begincodespacerange <00> <FF> endcodespacerange
${blocks.join('\n')}
endcmap CMapName currentdict /CMap defineresource pop end end`;
    const page = `q ${n2(W)} 0 0 ${n2(H)} 0 0 cm /Im Do Q\nBT 3 Tr\n${words.join('\n')}\nET`;

    const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)); // everything but the picture is ASCII
    const chunks = [], offsets = [];
    let at = 0;
    const add = (part) => { const b = typeof part === 'string' ? bytes(part) : part; chunks.push(b); at += b.length; };
    const obj = (dict, stream) => {
      offsets.push(at);
      add(`${offsets.length} 0 obj\n`);
      if (stream == null) add(dict);
      else { add(`<< ${dict} /Length ${stream.length} >>\nstream\n`); add(stream); add('\nendstream'); }
      add('\nendobj\n');
    };
    add('%PDF-1.4\n'); add(Uint8Array.of(37, 226, 227, 207, 211, 10)); // marks the file as binary
    obj('<< /Type /Catalog /Pages 2 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>');
    obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(W)} ${n2(H)}] /Contents 4 0 R /Resources << /XObject << /Im 5 0 R >> /Font << /F 6 0 R >> >> /Annots [9 0 R] >>`);
    obj('', page);
    obj(`/Type /XObject /Subtype /Image /Width ${px[0]} /Height ${px[1]} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, jpeg);
    obj(`<< /Type /Font /Subtype /Type3 /FontBBox [0 0 500 800] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << /e 8 0 R >> /Encoding << /Type /Encoding /Differences [0 ${'/e '.repeat(last + 1).trim()}] >> /FirstChar 0 /LastChar ${last} /Widths [${'500 '.repeat(last + 1).trim()}] /Resources << >> /ToUnicode 7 0 R >>`);
    obj('', cmap);
    obj('', '500 0 0 0 500 800 d1');
    obj(`<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${[link.x, H - link.y - link.h, link.x + link.w, H - link.y].map(n2).join(' ')}] /A << /S /URI /URI <${[...new TextEncoder().encode(link.url)].map((b) => hex(b, 2)).join('')}> >> >>`);
    obj(`<< /Title <FEFF${utf16(title)}> >>`);
    const xref = at;
    add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
    add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info ${offsets.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(at);
    chunks.reduce((pos, c) => { out.set(c, pos); return pos + c.length; }, 0);
    return out;
  }

  const api = { PAPER, SERIES, ticks, timeTicks, draw, pdf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Report = api;
})(typeof window !== 'undefined' ? window : globalThis);
