/*
 * Opens the app as an iPhone shows it, in a window you can use:  npm run iphone
 * Files the app would save, share or add to the calendar are written to web/tests/iphone/files.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { open } = require('./app.js');

const FILES = path.join(__dirname, 'files');
const SAYS = { save: 'Save to Files', share: 'share sheet', calendar: 'added to Calendar', print: 'print screen', copy: 'copied', theme: 'colour behind the clock' };

open({
  show: true,
  onRequest({ action, name, bytes, text, background }) {
    let what = text ?? background ?? name ?? '';
    if (bytes) {
      fs.mkdirSync(FILES, { recursive: true });
      what = path.join(FILES, path.basename(name));
      fs.writeFileSync(what, bytes);
    }
    console.log(`${SAYS[action] ?? action}: ${what}`);
    return true;
  },
}).then(async (app) => {
  app.page.on('pageerror', (e) => console.log('ERROR', e.message));
  await app.page.goto(app.url);
  console.log('Close the window or press Ctrl+C to stop.');
  await new Promise((resolve) => { app.page.on('close', resolve); app.browser.on('disconnected', resolve); });
  await app.close();
}).catch((e) => { console.error(e.message); process.exitCode = 1; });
