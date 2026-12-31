/*
 * Reads a bank's letter on this device: a PDF, or a scan or photo of one. Nothing is sent anywhere.
 * PDF.js gives the words of a PDF; Tesseract reads pictures. Both are in vendor/letter and load only when a
 * letter is opened, as they are far bigger than the rest of the app. letter.js finds the loan in the words.
 */
(function (root) {
  'use strict';
  const file = (name) => new URL(`vendor/letter/${name}`, document.baseURI).href;
  const PAGES = 40, PICTURES = 6; // reading a picture takes seconds, so only the first few pages that are pictures
  const LONG_SIDE = 2800; // about 240 dots an inch for an A4 page: small print stays readable, phones cope
  const PASSWORD_WRONG = 2; // pdf.js: PasswordResponses.INCORRECT_PASSWORD

  /** `kind` says what went wrong, for the words app.js shows: type, picture, pdf, loading or stopped. */
  class Problem extends Error { constructor(kind, cause) { super(kind, { cause }); this.kind = kind; } }

  /* ------------------------------ Tidying a picture ------------------------------ */
  // A picture here is { g: grey values, w, h }.
  function greyOf(canvas) {
    const { width: w, height: h } = canvas, a = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (a[i] * 77 + a[i + 1] * 150 + a[i + 2] * 29) >> 8;
    return { g, w, h };
  }
  /** How bright it is around each dot, so a shadow across the page doesn't count as ink. */
  function around({ g, w, h }, reach) {
    const sums = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), W = w + 1;
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; sums[(y + 1) * W + x + 1] = sums[y * W + x + 1] + row; } }
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - reach), y1 = Math.min(h, y + reach + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - reach), x1 = Math.min(w, x + reach + 1);
        out[y * w + x] = (sums[y1 * W + x1] - sums[y0 * W + x1] - sums[y1 * W + x0] + sums[y0 * W + x0]) / ((y1 - y0) * (x1 - x0));
      }
    }
    return out;
  }
  const INK = 0.8; // this much darker than its surroundings

  /** How far the lines of text lean, in degrees: at the right angle, rows are either full of ink or empty. */
  function tilt(pic) {
    const { g, w, h } = pic, light = around(pic, Math.round(w / 40)), dots = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] < light[y * w + x] * INK) dots.push(x - w / 2, y - h / 2);
    if (dots.length < 200) return 0;
    const score = (deg) => {
      const s = Math.sin(deg * Math.PI / 180), c = Math.cos(deg * Math.PI / 180), rows = new Uint32Array(h * 2);
      for (let i = 0; i < dots.length; i += 2) rows[Math.round(dots[i + 1] * c - dots[i] * s + h)]++;
      let sum = 0;
      for (let i = 1; i < rows.length; i++) sum += (rows[i] - rows[i - 1]) ** 2;
      return sum;
    };
    let best = 0, top = score(0) * 1.02; // leave it alone unless turning helps
    const look = (from, to, step) => { for (let d = from; d <= to + 1e-9; d += step) { const n = score(d); if (n > top) { top = n; best = d; } } };
    look(-10, 10, 0.5);
    look(best - 0.4, best + 0.4, 0.1);
    return best;
  }

  /** Evens out the light and takes away the ruled lines of tables: Tesseract skips the words in boxes otherwise. */
  function tidy(pic) {
    const { g, w, h } = pic, light = around(pic, Math.round(w / 30)), ink = new Uint8Array(w * h), out = new Uint8Array(w * h);
    for (let i = 0; i < g.length; i++) {
      out[i] = Math.min(255, (g[i] * 255) / Math.max(1, light[i] * 0.96));
      if (g[i] < light[i] * INK) ink[i] = 1;
    }
    // A line is a run of ink far longer than any stroke of a letter. It may lean a little, so look one dot to each side.
    const wipe = (length, across, step, side, min) => {
      for (let a = 0; a < across; a++) {
        let start = -1;
        for (let b = 0; b <= length; b++) {
          const i = a * side + b * step;
          const on = b < length && (ink[i] || (a && ink[i - side]) || (a < across - 1 && ink[i + side]));
          if (on) { if (start < 0) start = b; continue; }
          if (start >= 0 && b - start >= min) for (let k = start; k < b; k++) for (let d = -2; d <= 2; d++) if (a + d >= 0 && a + d < across) out[(a + d) * side + k * step] = 255;
          start = -1;
        }
      }
    };
    wipe(w, h, 1, w, Math.round(w / 18));
    wipe(h, w, w, 1, Math.round(w / 22));
    return { g: out, w, h };
  }

  function canvasOf(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.round(w); c.height = Math.round(h);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    return [c, x];
  }
  /** Straight, evenly lit and without ruled lines. */
  function prepare(source) {
    const { width: w, height: h } = source;
    const small = Math.min(1, 900 / Math.max(w, h)), [mini, m] = canvasOf(w * small, h * small);
    m.drawImage(source, 0, 0, mini.width, mini.height);
    const lean = tilt(greyOf(mini)), [c, x] = canvasOf(w, h);
    x.translate(w / 2, h / 2); x.rotate(-lean * Math.PI / 180); x.drawImage(source, -w / 2, -h / 2);
    const { g } = tidy(greyOf(c)), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let i = 0, j = 0; j < g.length; i += 4, j++) { a[i] = a[i + 1] = a[i + 2] = g[j]; a[i + 3] = 255; }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.putImageData(d, 0, 0);
    return c;
  }

  /* ------------------------------ The two readers ------------------------------ */
  /** langs: Tesseract's names, such as ['eng', 'hin', 'guj']. */
  async function pictureReader(langs, onProgress) {
    if (!root.Tesseract) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = file('tesseract.js'); s.onload = resolve;
        s.onerror = () => { s.remove(); reject(new Problem('loading')); };
        document.head.append(s);
      });
    }
    // The language files are compressed, but don't say so in their names: Android would unpack them while building the app.
    return root.Tesseract.createWorker(langs, 1, {
      workerPath: file('tesseract.worker.js'), workerBlobURL: false, corePath: file('tesseract-core.js'), langPath: file('').replace(/\/$/, ''), gzip: false, cacheMethod: 'none',
      logger: (m) => { if (m.status === 'recognizing text') onProgress(m.progress); },
      errorHandler: () => {}, // the promise says it too
    }).catch((e) => { throw new Problem('loading', e); });
  }
  async function readPicture(reader, source, page) {
    const { data } = await reader.recognize(prepare(source), {}, { blocks: true, text: false });
    return (data.blocks || []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).flatMap((l) => l.words).filter((w) => w.confidence > 20)
      .map((w) => ({ text: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1, page }));
  }

  let pdfjs = null;
  async function openPdf(data, askPassword) {
    pdfjs ||= import(file('pdf.js')).catch((e) => { pdfjs = null; throw new Problem('loading', e); });
    const lib = await pdfjs;
    lib.GlobalWorkerOptions.workerSrc = file('pdf.worker.js');
    const task = lib.getDocument({ data, wasmUrl: file(''), verbosity: 0 });
    let stopped = false;
    task.onPassword = (answer, why) => askPassword(why === PASSWORD_WRONG).then(answer, () => { stopped = true; task.destroy(); });
    try { return await task.promise; } catch (e) { throw new Problem(stopped ? 'stopped' : 'pdf', e); }
  }
  /** The words of a PDF page. A piece of text may hold several, so each gets its share of the width. */
  async function wordsOf(lib, page, number) {
    const view = page.getViewport({ scale: 1 }), words = [];
    for (const item of (await page.getTextContent()).items) {
      if (!item.str?.trim()) continue;
      const [a, b, c, d, x, y] = lib.Util.transform(view.transform, item.transform), h = Math.hypot(c, d);
      if (Math.abs(b) > Math.abs(a)) continue; // sideways, as in a margin
      const each = item.width / item.str.length;
      for (const m of item.str.matchAll(/\S+/g)) words.push({ text: m[0], x0: x + m.index * each, x1: x + (m.index + m[0].length) * each, y0: y - h * 0.8, y1: y + h * 0.2, page: number });
    }
    return joined(words);
  }
  /** Some PDFs place every few letters on their own. Pieces that touch are one word. */
  function joined(words) {
    const out = [];
    for (const w of words) {
      const last = out.at(-1), h = w.y1 - w.y0;
      if (last && Math.abs(last.y0 - w.y0) < h * 0.2 && w.x0 - last.x1 < h * 0.08 && w.x0 - last.x1 > -h * 0.3) { last.text += w.text; last.x1 = w.x1; } else out.push({ ...w });
    }
    return out;
  }
  async function pictureOf(page) {
    const size = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: LONG_SIDE / Math.max(size.width, size.height) });
    const [canvas, canvasContext] = canvasOf(view.width, view.height);
    await page.render({ canvas, canvasContext, viewport: view }).promise;
    return canvas;
  }
  async function pictureFrom(blob) {
    let bitmap;
    try { bitmap = await createImageBitmap(blob); } catch (e) { throw new Problem('picture', e); }
    const scale = Math.min(2, LONG_SIDE / Math.max(bitmap.width, bitmap.height)), [c, x] = canvasOf(bitmap.width * scale, bitmap.height * scale);
    x.imageSmoothingQuality = 'high';
    x.drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    return c;
  }

  /* ------------------------------ Reading a file ------------------------------ */
  const found = (got) => [got.amount, got.rate, got.months].filter(Boolean).length;

  /**
   * Resolves to what letter.js found. Rejects with a Problem.
   *   langs            for pictures, see pictureReader
   *   us               dates are month first
   *   signal           an AbortSignal: stop
   *   onProgress       called with { step: 'opening' | 'loading' | 'reading', page, pages, part: 0 to 1 }
   *   askPassword      called with whether the last one was wrong; a promise of the password
   */
  async function read(blob, { langs = ['eng'], us = false, signal, onProgress = () => {}, askPassword }) {
    const find = (words) => root.Letter.find(words, { us });
    let reader = null, pdf = null, at = {};
    const check = () => { if (signal?.aborted) throw new Problem('stopped'); };
    const stop = new Promise((_, reject) => { signal?.addEventListener('abort', () => reject(new Problem('stopped')), { once: true }); });
    stop.catch(() => {});
    const look = async (source, page, pages) => {
      at = { page, pages };
      if (!reader) {
        onProgress({ step: 'loading', ...at });
        reader = await pictureReader(langs, (part) => onProgress({ step: 'reading', part, ...at }));
        check();
      }
      onProgress({ step: 'reading', part: 0, ...at });
      return readPicture(reader, source, page);
    };
    const work = async () => {
      onProgress({ step: 'opening' });
      const start = new Uint8Array(await blob.slice(0, 1024).arrayBuffer()), isPdf = String.fromCharCode(...start).includes('%PDF-');
      if (!isPdf && !/^image\//.test(blob.type) && !/\.(jpe?g|png|webp|heic|bmp|gif)$/i.test(blob.name || '')) throw new Problem('type');
      if (!isPdf) { const picture = await pictureFrom(blob); check(); return find(await look(picture, 1, 1)); }

      pdf = await openPdf(new Uint8Array(await blob.arrayBuffer()), askPassword);
      check();
      const lib = await pdfjs, pages = Math.min(pdf.numPages, PAGES), scans = [];
      let words = [];
      for (let n = 1; n <= pages; n++) {
        const own = await wordsOf(lib, await pdf.getPage(n), n);
        check();
        if (own.reduce((t, w) => t + w.text.length, 0) < 40) scans.push(n);
        words.push(...own);
      }
      let got = find(words);
      if (found(got) === 3) return got;
      // Pages that are pictures, or all of them when the text made no sense: some PDFs hide what their letters stand for.
      if (!scans.length && !found(got)) { words = []; for (let n = 1; n <= pages; n++) scans.push(n); }
      const some = scans.slice(0, PICTURES);
      for (const [i, n] of some.entries()) {
        const picture = await pictureOf(await pdf.getPage(n));
        check();
        words.push(...await look(picture, i + 1, some.length));
        check();
        got = find(words);
        if (got.match) break;
      }
      return got;
    };
    try { return await Promise.race([work(), stop]); } catch (e) {
      throw e instanceof Problem ? e : new Problem(signal?.aborted ? 'stopped' : pdf ? 'pdf' : 'loading', e);
    } finally {
      reader?.terminate();
      pdf?.loadingTask.destroy();
    }
  }

  const LetterRead = { read, tilt, tidy, joined };
  if (typeof module !== 'undefined' && module.exports) module.exports = LetterRead;
  else root.LetterRead = LetterRead;
})(typeof window !== 'undefined' ? window : globalThis);
