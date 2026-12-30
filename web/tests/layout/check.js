/*
 * Runs inside the page (added by audit.js). window.layoutProblems() returns one line per
 * problem on screen now: "KIND :: element :: text".
 */
window.layoutProblems = () => {
  const W = document.documentElement.clientWidth;
  const found = new Set();
  const css = (e) => getComputedStyle(e);
  const box = (e) => e.getBoundingClientRect();
  const dialog = [...document.querySelectorAll('dialog[open]')].pop();
  const menu = document.querySelector('.menu-on .menu'); // open over the page
  const over = dialog || menu;
  const root = over || document.body;
  const up = function* (e) { for (let a = e; a && a !== document.body; a = a.parentElement) yield a; };
  const visible = (e) => { const r = box(e); return r.width > 1 && r.height > 1 && css(e).visibility !== 'hidden' && !e.closest('.sr-only, #toast'); };
  // Shortened on purpose: ends in "…" and has a tooltip with the full text.
  const shortened = (e) => [...up(e)].some((a) => a.title && css(a).textOverflow === 'ellipsis');
  const scroller = (e) => [...up(e)].find((a) => a.matches('.table-wrap, .tour-card, .dialog') && /auto|scroll/.test(css(a).overflowX));
  const id = (e) => (e.id ? `#${e.id.replace(/-\d+$/, '-N')}` : '');
  const name = (e) => {
    const near = e.closest('[id]');
    return `${near && near !== e ? `${id(near)} ` : ''}${e.tagName.toLowerCase()}${id(e)}${[...e.classList].map((c) => `.${c}`).join('')}`;
  };
  const add = (kind, e, text = '') => found.add(`${kind} :: ${name(e)} :: ${text.trim().replace(/\s+/g, ' ').slice(0, 44)}`);

  /** Width a field needs to show everything: measured on a copy with the same text style. */
  const sizes = (window.layoutSizes ||= new Map());
  function natural(field, optionText) {
    const c = css(field);
    const look = `font-size:${c.fontSize};font-family:${c.fontFamily};font-weight:${c.fontWeight};font-variant-numeric:${c.fontVariantNumeric};padding:${c.padding};border:${c.border}`;
    const key = `${field.type}|${optionText}|${look}`;
    if (!sizes.has(key)) {
      const copy = document.createElement(field.tagName);
      if (field.matches('select')) copy.append(new Option(optionText)); else copy.type = field.type;
      copy.style.cssText = `position:absolute;visibility:hidden;width:auto;min-width:0;max-width:none;field-sizing:fixed;${look}`;
      document.body.append(copy);
      sizes.set(key, box(copy).width);
      copy.remove();
    }
    return sizes.get(key);
  }

  if (!dialog && document.documentElement.scrollWidth > W) {
    const wide = (e) => box(e).width > 0 && box(e).right > W + 1;
    const causes = [...document.querySelectorAll('body *')].filter((e) => wide(e) && !e.closest('svg')
      && ![...up(e.parentElement)].some((a) => css(a).overflowX !== 'visible') && ![...e.children].some(wide));
    found.add(`PAGE-SCROLL :: ${causes.slice(0, 3).map(name).join(' + ') || '?'} ::`);
  }

  const pen = document.createElement('canvas').getContext('2d');
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg, canvas') || !visible(e)) continue;
    const c = css(e);
    if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && c.display !== 'inline') {
      if (/auto|scroll/.test(c.overflowX)) { if (!e.matches('.table-wrap')) add('INNER-SCROLL', e); }
      else if (/hidden|clip/.test(c.overflowX) && !e.matches('select, input') && !shortened(e)) add('CUT-TEXT', e, e.textContent);
    }
    if (e.matches('select')) {
      // Every choice must fit, unless the box resizes to the one picked.
      const cut = [...(c.fieldSizing === 'content' ? e.selectedOptions : e.options)].find((o) => natural(e, o.textContent) > box(e).width + 1);
      if (cut) add('CUT-SELECT', e, cut.textContent);
    } else if (e.matches('input[type="date"], input[type="time"]')) {
      if (natural(e) > box(e).width + 1) add('CUT-DATE', e);
    } else if (e.matches('input[type="number"], input[type="text"], input[type="email"]')) {
      const text = e.value || e.placeholder;
      pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
      const room = e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
      // Long free text (a name) may scroll in its box; amounts and short hints must fit.
      if (text.length < 16 && pen.measureText(text).width > room + 1) add(e.value ? 'CUT-INPUT' : 'CUT-PLACEHOLDER', e, text);
    }
  }

  // Text: words or numbers broken over two lines, spilling out of their box, or on top of other text.
  const range = document.createRange();
  const rects = () => [...range.getClientRects()].filter((r) => r.width > 0.5);
  const texts = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, el = node.parentElement;
    if (!node.data.trim() || !el || el.closest('svg, canvas, select, script, style') || !visible(el) || shortened(el)) continue;
    for (const m of node.data.matchAll(/\S{2,}/g)) {
      // Names without spaces (audit.js uses one) and words with a hyphen or slash may break.
      if (/withoutspaces|[-–—/@]/.test(m[0])) continue;
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      const rs = rects();
      if (rs.length > 1 && Math.abs(rs[0].top - rs[rs.length - 1].top) > 6) add(/\d/.test(m[0]) ? 'BROKEN-NUMBER' : 'BROKEN-WORD', el, m[0]);
    }
    range.selectNodeContents(node);
    const rs = rects();
    const sc = scroller(el);
    if (!rs.length || (sc && sc.matches('.table-wrap'))) continue;
    const holder = [...up(el)].find((a) => a === root || parseFloat(css(a).borderRightWidth) > 0 || css(a).backgroundColor !== 'rgba(0, 0, 0, 0)');
    if (holder && holder !== root && rs.some((r) => r.right > box(holder).right + 1 || r.left < box(holder).left - 1)) add('SPILL', holder, node.data);
    if (!over && !el.closest('.mini-bar')) texts.push({ el, rs, text: node.data.trim(), part: el.closest('.topbar, .form') });
  }
  const meet = (x, y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 7;
  texts.forEach((a, i) => {
    for (const b of texts.slice(i + 1, i + 25)) { // neighbours only
      if (a.part === b.part && a.rs.some((x) => b.rs.some((y) => meet(x, y)))) add('OVERLAP', a.el, `${a.text.slice(0, 20)} × ${b.text.slice(0, 20)}`);
    }
  });
  return [...found];
};
