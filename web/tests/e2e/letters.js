/*
 * Made-up bank letters for the tests, as a PDF, a picture of a page, and a PDF of a scanned page.
 * files/locked.pdf is the first of them with the password "asha1990".
 */
'use strict';

const HOME = [['Date:', '05/04/2025'], ['Sub:', 'Sanction of Home Loan'], ['Loan Amount', 'Rs. 35,00,000'], ['Rate of Interest', '8.65% p.a. (floating)'], ['Tenure', '240 months'],
  ['EMI', 'Rs. 30,707'], ['First EMI date', '05/06/2025'], ['Processing fee', 'Rs. 11,800'], ['Penal charges', '2% p.a. on overdue amount']];

/** Numbered objects into a file. pdf.js finds them without a table of where they are. */
function pdf(objects) {
  const parts = [Buffer.from('%PDF-1.4\n')];
  objects.forEach(([head, body], i) => {
    parts.push(Buffer.from(`${i + 1} 0 obj\n${body ? `<<${head}/Length ${body.length}>>\nstream\n` : `<<${head}>>\n`}`));
    if (body) parts.push(body, Buffer.from('\nendstream\n'));
    parts.push(Buffer.from('endobj\n'));
  });
  parts.push(Buffer.from('trailer\n<</Root 1 0 R>>\n%%EOF\n'));
  return Buffer.concat(parts);
}
const onePage = (resources) => [['/Type/Catalog/Pages 2 0 R'], ['/Type/Pages/Kids[3 0 R]/Count 1'], [`/Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<<${resources}>>`]];

/** A PDF with real text, as banks send. */
function letter(rows = HOME) {
  const text = rows.flatMap(([a, b = ''], i) => [[60, a], [280, b]].map(([x, t]) => `BT /F1 12 Tf ${x} ${760 - i * 28} Td (${t.replace(/[()\\]/g, '\\$&')}) Tj ET`)).join('\n');
  return pdf([...onePage('/Font<</F1 5 0 R>>'), ['', Buffer.from(text)], ['/Type/Font/Subtype/Type1/BaseFont/Helvetica']]);
}

/** A picture of a page with a ruled table, turned a little as in a photo. */
async function picture(page, { rows = HOME, turn = 1.5, type = 'image/png' } = {}) {
  const data = await page.evaluate(([list, deg, mime]) => {
    const c = document.createElement('canvas');
    c.width = 1400; c.height = 1300;
    const x = c.getContext('2d');
    x.fillStyle = '#e9e5dc'; x.fillRect(0, 0, c.width, c.height);
    x.translate(700, 650); x.rotate(deg * Math.PI / 180); x.translate(-700, -650);
    x.fillStyle = '#222'; x.strokeStyle = '#222'; x.lineWidth = 2; x.font = '30px Arial, Helvetica, sans-serif';
    list.forEach(([a, b], i) => {
      const y = 160 + i * 74;
      x.strokeRect(150, y, 420, 74); x.strokeRect(570, y, 620, 74);
      x.fillText(a, 172, y + 48); x.fillText(b, 592, y + 48);
    });
    return c.toDataURL(mime, 0.92).split(',')[1];
  }, [rows, turn, type]);
  return Buffer.from(data, 'base64');
}

/** A PDF that is only a picture, as a scanner makes. */
async function scan(page, options) {
  const jpeg = await picture(page, { ...options, type: 'image/jpeg' });
  return pdf([...onePage('/XObject<</P 5 0 R>>'), ['', Buffer.from('q 595 0 0 552 0 200 cm /P Do Q')],
    ['/Type/XObject/Subtype/Image/Width 1400/Height 1300/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode', jpeg]]);
}

module.exports = { letter, picture, scan, HOME };
