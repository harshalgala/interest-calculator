/* Saving to the account without a connection: what waits, what is sent, and what happens when two devices change the same thing. */
const test = require('node:test');
const assert = require('node:assert');
const Sync = require('../public/js/sync.js');

/** The account server, as cloud.js shows it. `down` cuts the connection; `lose` does the work but loses the answer. */
function server() {
  let clock = 0;
  const s = {
    rows: new Map(), down: false, lose: false, asked: [], refuse: null, before: null,
    at: () => `2026-01-01T00:00:${String(++clock).padStart(2, '0')}+00:00`,
    put(row) { const r = { summary: '', created_at: 'c', ...s.rows.get(row.id), ...row, updated_at: s.at() }; s.rows.set(r.id, r); return { ...r }; },
    names: () => [...s.rows.values()].map((r) => r.name).sort(),
  };
  const ask = (what, fn) => async (...args) => {
    s.asked.push(what);
    await s.before?.(what);
    if (s.down) throw Object.assign(new Error('Can’t reach the server.'), { later: true });
    if (s.refuse && what !== 'list') throw new Error(s.refuse);
    const answer = fn(...args);
    if (s.lose) throw Object.assign(new Error('Can’t reach the server.'), { later: true });
    return answer;
  };
  const current = (id, base) => { const r = s.rows.get(id); return r && (!base || r.updated_at === base) ? r : null; };
  s.cloud = {
    list: ask('list', () => [...s.rows.values()].map((r) => ({ ...r }))),
    create: ask('create', (row) => { if (s.rows.has(row.id)) throw Object.assign(new Error('duplicate key'), { duplicate: true }); return s.put(row); }),
    update: ask('update', (id, patch, base) => (current(id, base) ? s.put({ id, ...patch }) : null)),
    remove: ask('remove', (id, base) => { const r = current(id, base); if (r) s.rows.delete(id); return r && { id }; }),
  };
  return s;
}

/** A phone or computer: its own storage, and what the user was told. */
function device(srv, { user = 'u1', data = new Map(), room = true, locks } = {}) {
  let n = 0, tick = 0;
  const d = { data, told: [], timers: [], room };
  d.sync = Sync.create({
    storage: {
      getItem: (k) => data.get(k) ?? null, removeItem: (k) => data.delete(k), keys: () => [...data.keys()],
      setItem: (k, v) => { if (!d.room) throw new Error('QuotaExceededError'); data.set(k, v); },
    },
    cloud: srv.cloud, locks, newId: () => `${d.name}${++n}`, now: () => new Date(Date.UTC(2026, 5, 1, 0, 0, ++tick)).toISOString(),
    onChange: (events) => d.told.push(...events), later: (fn, ms) => { d.timers.push(ms); return ms; }, stop() {},
  });
  d.name = `d${++device.count}-`;
  if (user) d.sync.use(user);
  d.save = (name, amount, more) => d.sync.save({ name, type: 'loan', inputs: { amount }, summary: '', ...more });
  d.shows = () => d.sync.list?.map((x) => `${x.name}${x.pending ? '*' : ''}`);
  d.what = () => d.told.map((e) => e.what);
  return d;
}
device.count = 0;

test('sync: a save without a connection is kept, and sent when the connection is back', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  srv.down = true;
  const r = phone.save('Scooter', 1);
  assert.equal(r.kept, true);
  await phone.sync.sync();
  assert.deepEqual([phone.shows(), phone.sync.waiting, phone.sync.offline], [['Scooter*'], 1, true]);

  const reopened = device(srv, { data: phone.data }); // the app was closed in between
  assert.deepEqual(reopened.shows(), ['Scooter*']);
  srv.down = false;
  await reopened.sync.sync();
  assert.deepEqual([reopened.shows(), reopened.sync.waiting, reopened.sync.offline, srv.names()], [['Scooter'], 0, false, ['Scooter']]);
  assert.equal(srv.rows.has(r.id), true, 'the id made on the phone is the one in the account');
});

test('sync: changes, new names and deletes made without a connection arrive too', async () => {
  const srv = server(), phone = device(srv);
  for (const id of ['a', 'b', 'c']) srv.put({ id, name: id, type: 'loan', inputs: { amount: 1 } });
  await phone.sync.sync();
  srv.down = true;
  phone.sync.save({ id: 'a', base: srv.rows.get('a').updated_at, name: 'a', type: 'loan', inputs: { amount: 2 } });
  phone.sync.rename('b', 'bee');
  phone.sync.remove('c');
  phone.save('new', 1);
  phone.sync.remove(phone.sync.list.find((x) => x.name === 'new').id); // never left the phone
  await phone.sync.sync();
  assert.deepEqual(phone.shows(), ['bee*', 'a*']);
  srv.down = false;
  srv.asked = [];
  await phone.sync.sync();
  assert.deepEqual([srv.names(), srv.rows.get('a').inputs.amount, phone.shows()], [['a', 'bee'], 2, ['bee', 'a']]);
  assert.deepEqual(srv.asked, ['list', 'update', 'update', 'remove']);
});

test('sync: the same calculation changed on two devices keeps both', async () => {
  const srv = server(), row = srv.put({ id: 'a', name: 'Home', type: 'loan', inputs: { amount: 1 } });
  const phone = device(srv), laptop = device(srv);
  await phone.sync.sync(); await laptop.sync.sync();
  srv.down = true;
  phone.save('Home', 2, { id: 'a', base: row.updated_at });
  await phone.sync.sync();
  srv.down = false;
  laptop.save('Home', 3, { id: 'a', base: row.updated_at });
  await laptop.sync.sync();
  await phone.sync.sync();
  assert.deepEqual([...srv.rows.values()].map((r) => [r.name, r.inputs.amount]), [['Home', 3], ['Home (copy)', 2]]);
  const told = phone.told.find((e) => e.what === 'copied');
  assert.deepEqual([told.id, told.was, told.copy, told.to], ['a', row.updated_at, 'Home (copy)', phone.sync.list.find((x) => x.name === 'Home (copy)').id]);
  assert.equal(phone.sync.waiting, 0);
});

test('sync: also when the other change arrives while this one is on its way', async () => {
  const srv = server(), row = srv.put({ id: 'a', name: 'Home', type: 'loan', inputs: { amount: 1 } }), phone = device(srv);
  await phone.sync.sync();
  srv.before = (what) => { if (what === 'update') { srv.before = null; srv.put({ id: 'a', inputs: { amount: 9 } }); } };
  phone.save('Home', 2, { id: 'a', base: row.updated_at });
  await phone.sync.sync();
  assert.deepEqual([...srv.rows.values()].map((r) => [r.name, r.inputs.amount]), [['Home', 9], ['Home (copy)', 2]]);
});

test('sync: saving over a version that changed after it was opened makes a copy', async () => {
  const srv = server(), row = srv.put({ id: 'a', name: 'Home', type: 'loan', inputs: { amount: 1 } }), phone = device(srv);
  await phone.sync.sync();
  srv.put({ id: 'a', inputs: { amount: 5 } });
  await phone.sync.sync({ list: true }); // the page still shows amount 1
  const r = phone.save('Home', 2, { id: 'a', base: row.updated_at });
  assert.deepEqual([r.copy, r.name], [true, 'Home (copy)']);
  await phone.sync.sync();
  assert.deepEqual([...srv.rows.values()].map((x) => x.inputs.amount), [5, 2]);
});

test('sync: the same change on both devices is no conflict', async () => {
  const srv = server(), row = srv.put({ id: 'a', name: 'Home', type: 'loan', inputs: { amount: 1, rate: 8 } }), phone = device(srv);
  await phone.sync.sync();
  phone.sync.save({ id: 'a', base: row.updated_at, type: 'loan', inputs: { amount: 2, rate: 8 } });
  srv.put({ id: 'a', inputs: { rate: 8, amount: 2 } });
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows()], [['Home'], ['Home']]);
});

test('sync: deleted on one device, changed on the other: the changed one stays', async () => {
  const srv = server();
  const a = srv.put({ id: 'a', name: 'a', type: 'loan', inputs: { amount: 1 } });
  srv.put({ id: 'b', name: 'b', type: 'loan', inputs: { amount: 1 } });
  srv.put({ id: 'c', name: 'c', type: 'loan', inputs: { amount: 1 } });
  const phone = device(srv);
  await phone.sync.sync();
  srv.down = true;
  phone.save('a', 2, { id: 'a', base: a.updated_at });
  phone.sync.remove('b');
  srv.down = false;
  srv.rows.delete('a'); srv.rows.delete('c');
  srv.put({ id: 'b', inputs: { amount: 7 } });
  await phone.sync.sync();
  assert.deepEqual([...srv.rows.values()].map((r) => [r.id, r.inputs.amount]), [['b', 7], ['a', 2]]);
  assert.deepEqual(phone.told.filter((e) => ['gone', 'restored'].includes(e.what)).map((e) => [e.what, e.id]), [['restored', 'b'], ['gone', 'c']]);
  assert.equal(phone.sync.waiting, 0);
});

test('sync: an answer that got lost doesn’t save twice or make a copy', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  srv.lose = true;
  const { id } = phone.save('Scooter', 1);
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows()], [['Scooter'], ['Scooter*']]);
  phone.save('Scooter', 2, { id }); // and changed before the next try
  srv.lose = false;
  await phone.sync.sync();
  assert.deepEqual([srv.names(), srv.rows.get(id).inputs.amount, phone.shows()], [['Scooter'], 2, ['Scooter']]);

  srv.lose = true;
  phone.save('Scooter', 3, { id });
  await phone.sync.sync();
  srv.lose = false;
  await phone.sync.sync();
  srv.lose = true;
  phone.sync.remove(id);
  await phone.sync.sync();
  srv.lose = false;
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows(), phone.what().includes('copied')], [[], [], false]);
});

test('sync: sending again what had arrived before the app was closed', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  srv.lose = true;
  phone.save('Scooter', 1);
  await phone.sync.sync();
  srv.lose = false; srv.asked = [];
  const reopened = device(srv, { data: phone.data });
  await reopened.sync.sync();
  assert.deepEqual([srv.asked, srv.names(), reopened.shows()], [['create', 'list'], ['Scooter'], ['Scooter']]);
});

test('sync: a change made while the last one is being sent is sent after it', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  const { id } = phone.save('Scooter', 1);
  srv.before = (what) => { if (what === 'create') { srv.before = null; phone.save('Scooter', 2, { id }); } };
  await phone.sync.sync();
  assert.deepEqual([srv.names(), srv.rows.get(id).inputs.amount, phone.sync.waiting], [['Scooter'], 2, 0]);

  srv.before = (what) => { if (what === 'update') { srv.before = null; phone.sync.remove(id); } };
  phone.save('Scooter', 3, { id });
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows()], [[], []]);
});

test('sync: what the server refuses is kept and named, and doesn’t hold up the rest', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  const { id } = phone.save('Too big', 1);
  srv.refuse = 'Too big for the account.';
  await phone.sync.sync();
  srv.refuse = null;
  phone.save('Fine', 1);
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.sync.refused.map((x) => x.error), phone.sync.waiting], [['Fine'], ['Too big for the account.'], 0]);
  assert.deepEqual(phone.told.find((e) => e.what === 'refused'), { what: 'refused', id, name: 'Too big', why: 'Too big for the account.' });
  await phone.sync.retry();
  assert.deepEqual([srv.names(), phone.sync.refused], [['Fine', 'Too big'], []]);
});

test('sync: tries again by itself, less and less often', async () => {
  const srv = server(), phone = device(srv);
  srv.down = true;
  phone.save('Scooter', 1);
  for (let i = 0; i < 6; i++) await phone.sync.sync();
  assert.deepEqual(phone.timers.map((ms) => ms / 1000), [5, 10, 20, 40, 60, 60]);
  srv.down = false;
  await phone.sync.sync();
  assert.equal(phone.timers.length, 6, 'nothing left to do');
});

test('sync: the connection comes back while a try is failing: it tries again at once', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  srv.down = true;
  phone.save('Scooter', 1);
  for (let i = 0; i < 3; i++) await phone.sync.sync();
  let fail;
  srv.before = () => new Promise((done) => { fail = done; });
  const busy = phone.sync.sync(); // this one is still waiting for the server…
  await new Promise(setImmediate);
  phone.sync.sync({ list: true, fresh: true }); // …when the connection is back
  srv.before = () => { srv.down = false; }; // from the next question on
  fail();
  await busy;
  assert.deepEqual([phone.shows(), phone.sync.waiting, phone.sync.offline, srv.names()], [['Scooter'], 0, false, ['Scooter']]);

  // Still no connection after all: one more try, and then it waits, but not as long as before.
  srv.before = null; srv.down = true;
  phone.save('Car', 2);
  for (let i = 0; i < 3; i++) await phone.sync.sync();
  srv.asked = []; phone.timers.length = 0;
  await phone.sync.sync({ list: true, fresh: true });
  assert.deepEqual([srv.asked, phone.timers], [['list'], [5000]]);
});

test('sync: signing out removes everything; being signed out keeps what wasn’t sent', async () => {
  const srv = server(), phone = device(srv);
  srv.put({ id: 'a', name: 'a', type: 'loan', inputs: {} });
  await phone.sync.sync();
  srv.down = true;
  phone.save('waits', 1);
  await phone.sync.sync();
  assert.equal(phone.sync.release(), 1);
  assert.deepEqual([phone.sync.list, phone.sync.left()], [null, 1]);
  assert.doesNotMatch([...phone.data.values()].join(), /"a"/, 'only what the account doesn’t have yet');

  phone.sync.use('someone else');
  assert.deepEqual([phone.shows(), phone.sync.left()], [undefined, 1], 'not shown to another user');
  srv.down = false;
  phone.sync.use('u1');
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows()], [['a', 'waits'], ['waits', 'a']]);
  phone.sync.forget();
  assert.equal(phone.data.size, 0);
});

test('sync: signing out while something is on its way leaves nothing behind', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  for (const step of ['create', 'list']) {
    phone.sync.use('u1');
    phone.save('Scooter', 1);
    srv.before = (what) => { if (what === step) { srv.before = null; phone.sync.forget(); } };
    await phone.sync.sync({ list: true });
    assert.equal(phone.data.size, 0, step);
  }
});

test('sync: a device without room still sends, and says it couldn’t keep it', async () => {
  const srv = server(), phone = device(srv);
  await phone.sync.sync();
  phone.room = false;
  srv.down = true;
  assert.equal(phone.save('Scooter', 1).kept, false);
  await phone.sync.sync();
  assert.deepEqual(phone.shows(), ['Scooter*']);
  srv.down = false;
  await phone.sync.sync();
  assert.deepEqual([srv.names(), phone.shows()], [['Scooter'], ['Scooter']]);
});

test('sync: two tabs share one list and don’t send twice', async () => {
  const srv = server(), data = new Map();
  let turn = Promise.resolve();
  const locks = { request: (name, fn) => (turn = turn.then(fn)) };
  const one = device(srv, { data, locks }), two = device(srv, { data, locks });
  await one.sync.sync();
  one.save('Scooter', 1);
  await Promise.all([one.sync.sync(), two.sync.sync()]);
  assert.deepEqual([srv.asked, two.shows(), two.timers], [['list', 'create'], ['Scooter'], []]);
});

test('sync: a very long list from the server may be cut short, so nothing is dropped', async () => {
  const srv = server(), phone = device(srv);
  srv.put({ id: 'old', name: 'old', type: 'loan', inputs: {} });
  await phone.sync.sync();
  const list = srv.cloud.list;
  srv.rows.delete('old');
  for (let i = 0; i < 1000; i++) srv.rows.set(`r${i}`, { id: `r${i}`, name: `r${i}`, type: 'loan', inputs: {}, updated_at: 'x' });
  await list();
  await phone.sync.sync({ list: true });
  assert.equal(phone.sync.list.length, 1001);
});

test('sync: nothing is saved for nobody', () => {
  const phone = device(server(), { user: null });
  assert.throws(() => phone.save('Scooter', 1), /Nobody is signed in/);
  assert.deepEqual([phone.data.size, phone.sync.list], [0, null]);
});

test('sync: names of copies fit in the database', async () => {
  const srv = server(), name = 'n'.repeat(120), row = srv.put({ id: 'a', name, type: 'loan', inputs: { amount: 1 } }), phone = device(srv);
  await phone.sync.sync();
  srv.put({ id: 'a', inputs: { amount: 5 } });
  phone.save(name, 2, { id: 'a', base: row.updated_at });
  await phone.sync.sync();
  assert.deepEqual([...srv.rows.values()].map((r) => r.name.length), [120, 120]);
});
