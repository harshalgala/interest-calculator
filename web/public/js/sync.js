/*
 * Keeps the calculations in the account on this device too, so saving, opening, renaming and deleting
 * work without a connection. A change is written here first, marked as waiting, and sent to the account
 * as soon as the server can be reached. No page parts and no network here: app.js shows it, cloud.js sends it.
 *
 * A calculation is the server's row. While a change waits, it also has:
 *   pending  'new', 'edit' or 'delete'
 *   base     the server's updated_at the change was made to. If the server has another one by now, it was
 *            changed on another device too, and both versions are kept
 *   rev      counts the changes made here, to notice one made while an earlier one was on its way
 *   sent     what was last sent, to recognise it if the answer got lost
 *   at       when it was changed here
 *   error    why the server refused it. It isn't sent again until it is changed or the user asks
 */
(function (root) {
  'use strict';
  const KEY = 'cic.account.'; // + the user's id
  const FULL = 1000; // the server sends at most this many rows, so a longer list may be cut short
  const PAUSES = [5, 10, 20, 40, 60]; // seconds between tries

  /** The same value? The database keeps an object's keys in its own order. */
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
  }
  const content = ({ name, type, inputs }) => ({ name, type, inputs });
  const copyName = (name) => `${name.slice(0, 113)} (copy)`;

  /**
   * storage: getItem, setItem, removeItem and keys(). cloud: list, create, update and remove, whose errors say
   * `later` when it is worth trying again and `duplicate` when the id is already there.
   * onChange(events) runs after every change. events: [{ what, id, … }], see `tell`.
   */
  function create({ storage, cloud, newId, now = () => new Date().toISOString(), onChange = () => {}, locks = null, awake = () => true, later = setTimeout, stop = clearTimeout }) {
    let uid = null;
    let text = null, state = null; // what was last read, so it is only parsed when it changed
    let unkept = null; // held here when the device has no room for it
    let running = null, again = false, back = false, wantList = false, tries = 0, timer = null;
    let offline = false, problem = '';

    function read() {
      if (unkept) return unkept;
      let t = null;
      try { t = storage.getItem(KEY + uid); } catch { /* storage is blocked */ }
      if (t == null || t !== text) {
        let s = null;
        try { s = JSON.parse(t); } catch { /* damaged */ }
        state = Array.isArray(s?.items) ? s : { listed: false, items: [] };
        text = t;
      }
      return state;
    }
    /** False if the device has no room: then it lasts until the app is closed. */
    function write(s) {
      const t = JSON.stringify(s);
      try { storage.setItem(KEY + uid, t); text = t; state = s; unkept = null; return true; } catch { unkept = s; return false; }
    }
    const find = (id) => (uid ? read().items.find((x) => x.id === id && x.pending !== 'delete') : undefined);
    const waiting = () => (uid ? read().items.filter((x) => x.pending) : []);

    /** Marks a calculation as changed here. */
    function change(it, patch, pending = 'edit') {
      if (!it.pending) it.base = it.updated_at;
      if (it.pending !== 'new' || pending === 'delete') it.pending = pending;
      Object.assign(it, patch, { at: now(), rev: (it.rev || 0) + 1 });
      delete it.error;
    }
    const asNew = ({ name, type, inputs, summary, created_at }, id) => ({ id, name, type, inputs, summary, created_at, updated_at: now(), at: now(), pending: 'new', rev: 1 });

    /**
     * Saves a calculation. With an id it changes that one, unless `base` shows that another device changed it
     * after it was opened here: then this becomes a copy. Returns { id, name, copy, kept }. `kept` is false if
     * this device had no room for it.
     */
    function save({ id, base, name, type, inputs, summary }) {
      if (!uid) throw new Error('Nobody is signed in.'); // never put it where nobody finds it
      const s = read(), patch = { type, inputs, summary: String(summary || '').slice(0, 300) };
      const it = id && find(id);
      const copy = !!it && it.pending !== 'new' && !!base && base !== (it.base || it.updated_at) && !same(it.inputs, inputs);
      if (it && !copy) {
        change(it, patch);
        return done(s, { id, name: it.name, copy });
      }
      const item = asNew({ ...patch, name: copy ? copyName(name) : name, created_at: now() }, newId());
      s.items.push(item);
      return done(s, { id: item.id, name: item.name, copy });
    }
    function done(s, result) {
      const kept = write(s);
      onChange([]);
      return { ...result, kept };
    }
    function rename(id, name) {
      const it = find(id);
      if (it) { change(it, { name }); done(read()); }
    }
    function remove(id) {
      const s = read(), it = find(id);
      if (!it) return;
      if (it.pending === 'new' && !it.sent) s.items = s.items.filter((x) => x !== it); // the server never saw it
      else change(it, {}, 'delete');
      done(s);
    }

    /** Puts the server's list and the changes waiting here together. Returns what the user should know. */
    function merge(s, rows) {
      const tell = [], theirs = new Map(rows.map((r) => [r.id, r])), items = [];
      for (const it of s.items) {
        const row = theirs.get(it.id);
        theirs.delete(it.id);
        if (!row) {
          if (it.pending === 'new' || rows.length >= FULL) items.push(it);
          else if (it.pending === 'edit') items.push({ ...asNew(it, it.id), rev: it.rev }); // deleted there, changed here: keep it
          else if (!it.pending) tell.push({ what: 'gone', id: it.id });
        } else if (!it.pending) {
          items.push(row);
        } else if (it.pending === 'delete') {
          const ours = !it.base || row.updated_at === it.base || same(content(row), it.sent);
          items.push(ours ? { ...it, base: row.updated_at } : row); // changed there after all: keep it
          if (!ours) tell.push({ what: 'restored', id: it.id, name: row.name });
        } else if (same(content(row), content(it))) {
          items.push(row); // it had arrived
          tell.push({ what: 'saved', id: it.id, was: it.base, base: row.updated_at });
        } else if (row.updated_at === it.base) {
          items.push(it);
        } else if (same(content(row), it.sent)) { // it had arrived, and was changed again here
          items.push({ ...it, pending: 'edit', base: row.updated_at, updated_at: row.updated_at });
          tell.push({ what: 'saved', id: it.id, was: it.base, base: row.updated_at, more: true });
        } else {
          const copy = asNew({ ...it, name: copyName(it.name) }, newId());
          items.push(row, copy);
          tell.push({ what: 'copied', id: it.id, was: it.base, to: copy.id, name: it.name, copy: copy.name });
        }
      }
      s.items = [...items, ...theirs.values()];
      s.listed = true;
      return tell;
    }

    /** Sends one change. True if the server had something else by now, so its list is needed. */
    async function send(id) {
      const s = read(), it = s.items.find((x) => x.id === id);
      if (!it?.pending) return false;
      const { rev, base, pending, name, type, inputs, summary } = it;
      if (pending !== 'delete') { it.sent = content(it); write(s); }
      let row;
      try {
        if (pending === 'new') row = await cloud.create({ id, name, type, inputs, summary });
        else if (pending === 'edit') row = await cloud.update(id, { name, type, inputs, summary }, base);
        else row = await cloud.remove(id, base);
      } catch (e) {
        if (e.duplicate) return true;
        if (e.later) throw e;
        const s2 = read(), it2 = s2.items.find((x) => x.id === id);
        if (it2?.rev === rev) { it2.error = e.message; write(s2); onChange([{ what: 'refused', id, name, why: e.message }]); }
        return false;
      }
      if (!row) return true;
      const s2 = read(), it2 = s2.items.find((x) => x.id === id);
      if (!it2) return false;
      const more = it2.rev !== rev; // changed again meanwhile
      if (more) {
        Object.assign(it2, { base: row.updated_at ?? it2.base, updated_at: row.updated_at ?? it2.updated_at });
        if (it2.pending === 'new') it2.pending = 'edit';
      } else s2.items = s2.items.flatMap((x) => (x !== it2 ? [x] : pending === 'delete' ? [] : [row]));
      write(s2);
      onChange([pending === 'delete' ? { what: 'deleted', id } : { what: 'saved', id, was: base, base: row.updated_at, more }]);
      return false;
    }

    async function round() {
      const who = uid;
      const gone = () => uid !== who; // signed out, or someone else signed in
      try {
        for (let i = 0; i < 5; i++) {
          if (wantList) {
            const rows = await cloud.list();
            if (gone()) return;
            wantList = false;
            const s = read(), tell = merge(s, rows);
            write(s);
            onChange(tell);
          }
          const ids = waiting().filter((x) => !x.error).map((x) => x.id);
          if (!ids.length) break;
          for (const id of ids) {
            if (await send(id)) wantList = true;
            if (gone()) return;
          }
        }
        offline = false; problem = '';
        if (!wantList) tries = 0;
      } catch (e) {
        if (gone()) return;
        if (!e.later) console.error(e);
        offline = true; problem = e.message; wantList = true; again = back;
      }
    }

    /**
     * Sends what is waiting; with `list`, first asks what changed on other devices. `fresh` when the connection may be
     * back: a try that is under way may still fail from before, so then there is one more, and no long wait after it.
     * Resolves when it is done or has to wait, so look at `waiting` afterwards.
     */
    function sync({ list = false, fresh = false } = {}) {
      if (!uid) return Promise.resolve();
      wantList ||= list || !read().listed;
      again = true;
      if (fresh) { back = true; tries = 0; }
      if (running) return running;
      stop(timer);
      const go = async () => { while (again && uid) { again = back = false; await round(); } };
      const mine = locks ? locks.request('cic.sync', go) : go(); // two tabs take turns
      running = mine.catch((e) => console.error(e)).finally(() => {
        running = null;
        const more = uid && (offline || again || wantList || waiting().some((x) => !x.error));
        again = false;
        if (more && awake()) timer = later(() => sync(), PAUSES[Math.min(tries++, PAUSES.length - 1)] * 1000);
        onChange([]);
      });
      onChange([]);
      return running;
    }
    /** Tries everything now, also what the server refused before. */
    function retry() {
      const s = read();
      if (s.items.some((x) => x.error)) { for (const x of s.items) delete x.error; write(s); }
      return sync({ list: true, fresh: true });
    }

    /** Switches to a user's calculations, or to none. */
    function use(id) {
      stop(timer);
      uid = id; text = state = unkept = null; offline = false; problem = ''; wantList = false; again = false; tries = 0;
    }
    function drop() { try { storage.removeItem(KEY + uid); } catch { /* storage is blocked */ } use(null); }

    return {
      use, save, rename, remove, find, sync, retry,
      /** Signed out by the user: nothing stays on this device. */
      forget: () => { if (uid) drop(); },
      /** Signed out by itself: keep only what the account doesn't have yet, for the next sign-in. Returns how many. */
      release() {
        if (!uid) return 0;
        const s = read(), left = s.items.filter((x) => x.pending);
        if (!left.length) { drop(); return 0; }
        write({ listed: false, items: left });
        use(null);
        return left.length;
      },
      /** Changes still waiting here for users who are signed out. */
      left() {
        try {
          return storage.keys().filter((k) => k.startsWith(KEY) && k !== KEY + uid)
            .reduce((n, k) => n + (JSON.parse(storage.getItem(k))?.items || []).filter((x) => x.pending).length, 0);
        } catch { return 0; }
      },
      /** Is this storage key ours? Another tab changed it. */
      owns: (key) => !!uid && key === KEY + uid,
      /** The calculations, newest first, or null if they aren't known yet. */
      get list() {
        if (!uid) return null;
        const s = read(), when = (x) => Date.parse(x.at || x.updated_at) || 0;
        return s.listed || s.items.length ? s.items.filter((x) => x.pending !== 'delete').sort((a, b) => when(b) - when(a)) : null;
      },
      get waiting() { return waiting().filter((x) => !x.error).length; },
      get refused() { return waiting().filter((x) => x.error); },
      get busy() { return !!running; },
      get offline() { return offline; },
      get problem() { return problem; },
    };
  }

  const api = { create, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sync = api;
})(typeof window !== 'undefined' ? window : globalThis);
