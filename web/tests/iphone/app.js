/*
 * Stands in for the iPhone app on a computer without a Mac: Safari's engine at an iPhone's size, with the
 * app's side of native.js connected. What the real app does in Swift (ios/LoanCalculator/Bridge) is only noted here.
 */
'use strict';
const { serve } = require('../../serve.js');

const PAGE = { viewport: { width: 402, height: 778 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' };

/** Why Safari's engine didn't start, with the one command that fixes it. */
function whyNot(message) {
  if (/missing dependencies|error while loading shared libraries/.test(message)) {
    const packages = message.split('apt-get install ')[1]?.match(/\b(lib|gstreamer)[\w.+-]+/g);
    return `Safari’s engine is installed, but this computer lacks libraries it needs. Run once: ${packages ? `sudo apt-get install ${packages.join(' ')}` : 'npm run setup:iphone'}`;
  }
  return /playwright install/.test(message) ? 'Safari’s engine isn’t installed yet. Run once: npm run setup:iphone' : message;
}

/**
 * onRequest(request) answers what the page asks for: true for done, false for cancelled.
 * files: requests carry `bytes`. Resolves to { browser, page, url, close }.
 */
async function open({ show = false, options = {}, onRequest = () => true } = {}) {
  let webkit;
  try { ({ webkit } = require('playwright')); } catch { throw new Error('Playwright is needed: npm install'); }
  const server = await serve();
  const browser = await webkit.launch({ headless: !show }).catch((e) => {
    server.close();
    throw new Error(whyNot(e.message));
  });
  // A window on the computer's screen is drawn at its own scale.
  const context = await browser.newContext({ ...PAGE, ...(show ? { deviceScaleFactor: undefined } : {}), ...options });
  await context.exposeFunction('iosAppAnswers', async (text) => {
    const { data, ...request } = JSON.parse(text);
    if (data) request.bytes = Buffer.from(data, 'base64');
    return JSON.stringify({ id: request.id, ok: await onRequest(request) === true });
  });
  await context.addInitScript(() => {
    Object.defineProperty(window, 'webkit', { value: { messageHandlers: { IOSApp: { postMessage: (text) => window.iosAppAnswers(text) } } } });
  });
  const page = await context.newPage();
  return { browser, context, page, url: server.url, close: async () => { await browser.close(); server.close(); } };
}

module.exports = { open };
