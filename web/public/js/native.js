/*
 * What is different inside the Android app (see android/ and docs/ANDROID.md).
 * The app shows these same pages in a WebView, which can't download, share or print by itself, so
 * those go to the app as messages. MainActivity adds window.AndroidApp to these pages only.
 * On the website window.Native is null and nothing here runs.
 */
(function (root) {
  'use strict';

  /** port: { postMessage(text), onmessage }. Every request gets one answer: { id, ok }. */
  function connect(port) {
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
      save: withFile('save'),   // asks where to keep it
      share: withFile('share'),
      open: withFile('open'),   // in another app, such as the calendar
      print: (name) => ask('print', { name }),
      copy: (text) => ask('copy', { text }),
      /** Match the bars at the top and bottom of the phone to the page. */
      theme: (background) => ask('theme', { background }),
      // app.js sets this. The back button calls it; false means there was nothing to go back from.
      back: () => false,
    };
  }

  const Native = root.AndroidApp ? connect(root.AndroidApp) : null;
  if (typeof module !== 'undefined' && module.exports) module.exports = { connect };
  else root.Native = Native;
})(typeof window !== 'undefined' ? window : globalThis);
