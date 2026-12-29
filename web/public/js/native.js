/*
 * What is different inside the Android and iPhone apps (see android/, ios/ and docs/APPS.md).
 * The apps show these same pages in a web view, which can't download, share or print by itself, so
 * those go to the app as messages. Each app adds its own way in, to these pages only:
 *   Android: window.AndroidApp       iPhone and iPad: window.webkit.messageHandlers.IOSApp
 * On the website there is neither, and window.Native is null.
 */
(function (root) {
  'use strict';
  const SITE = 'https://harshalgala.github.io/interest-calculator/';

  /**
   * port: { postMessage(text), onmessage }. Every request gets one answer: { id, ok }.
   * about: { platform: 'android' | 'ios', device: 'phone' | 'iPad' }, for wording.
   */
  function connect(port, about = {}) {
    const waiting = new Map();
    let last = 0;
    port.onmessage = (e) => {
      const { id, ok } = JSON.parse(e.data);
      waiting.get(id)?.(ok === true);
      waiting.delete(id);
    };
    /** True when it was done, false when it was cancelled or failed. */
    const ask = (action, data = {}) => new Promise((resolve) => {
      waiting.set(++last, resolve);
      port.postMessage(JSON.stringify({ id: last, action, ...data }));
    });
    const base64 = async (blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
      return btoa(text);
    };
    const withFile = (action) => async (file) => ask(action, { name: file.name, type: file.type, data: await base64(file) });
    return {
      ...about,
      save: withFile('save'),         // asks where to keep it
      share: withFile('share'),
      calendar: withFile('calendar'), // an .ics file: Android opens the calendar app, iPhone adds the events
      print: (name) => ask('print', { name }),
      copy: (text) => ask('copy', { text }),
      /** Match the bars at the top and bottom of the screen to the page. */
      theme: (background) => ask('theme', { background }),
      // app.js sets this. Android's back button calls it; false means there was nothing to go back from.
      back: () => false,
    };
  }

  /** The iPhone app answers each message with a promise; give it the same shape as Android's. */
  function iosPort(handler) {
    const port = { postMessage: (text) => { handler.postMessage(text).then((data) => port.onmessage({ data })); } };
    return port;
  }

  function find() {
    if (root.AndroidApp) return connect(root.AndroidApp, { platform: 'android', device: 'phone' });
    const ios = root.webkit?.messageHandlers?.IOSApp;
    // An iPad says it is a Mac.
    return ios ? connect(iosPort(ios), { platform: 'ios', device: /iPhone|iPod/.test(root.navigator.userAgent) ? 'phone' : 'iPad' }) : null;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { connect, iosPort, SITE };
  else {
    root.Native = find();
    // For links to this page. The iPhone app's own address opens nowhere else, so apps use the website's.
    root.pageUrl = root.Native ? SITE : location.origin + location.pathname;
  }
})(typeof window !== 'undefined' ? window : globalThis);
