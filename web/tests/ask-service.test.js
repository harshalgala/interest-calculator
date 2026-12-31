const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Ask = require('../public/js/ask.js');

const SITE = 'https://harshalgala.github.io';
const load = async () => ({ ...await import('../../ask/questions.mjs'), service: (await import('../../ask/worker.mjs')).default });
/** The service with a stand-in for the AI, which gives `answer` or throws it. */
function env(answer, { allowed = true } = {}) {
  const calls = [], keys = [];
  return {
    calls, keys, SITES: `${SITE} loancalculator://app`,
    LIMIT: { limit: async ({ key }) => { keys.push(key); return { success: allowed }; } },
    AI: { run: async (model, input) => { calls.push({ model, input }); if (answer instanceof Error) throw answer; return answer; } },
  };
}
const said = (o) => ({ choices: [{ message: { role: 'assistant', content: typeof o === 'string' ? o : JSON.stringify(o) } }] });
const post = (body, headers = {}) => new Request('https://loan-questions.example.workers.dev/', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('service: keeps only words that are in the question', async () => {
  const { clean } = await load();
  const q = 'What if I pay ₹5,000 extra a month on my home loan?';
  assert.deepEqual(clean({ kind: 'extra', monthly: '5000', loan: 'Home Loan' }, q), { kind: 'extra', monthly: '5000', loan: 'Home Loan' });
  assert.deepEqual(clean({ kind: 'extra', monthly: 5000 }, q), { kind: 'extra', monthly: '5000' });
  assert.deepEqual(clean({ kind: 'extra', monthly: '6000', rate: '8.5%', loan: 'car' }, q), { kind: 'extra' }, 'made up');
  assert.deepEqual(clean({ kind: 'extra', monthly: '5,000' }, 'pay 15,000 more'), { kind: 'extra' }, 'part of a number');
  assert.deepEqual(clean({ kind: 'extra', monthly: '15' }, 'at 15.5%'), { kind: 'extra' });
  assert.deepEqual(clean({ kind: 'rate', rate: '0.5 %', change: 'sideways' }, 'दर ०.५% बढ़े'), { kind: 'rate', rate: '0.5 %' });
  assert.deepEqual(clean({ kind: 'goal', amount: '1 करोड़', time: '10 साल' }, '10 साल में 1 करोड़ चाहिए'), { kind: 'goal', amount: '1 करोड़', time: '10 साल' });
  assert.deepEqual(clean({ kind: 'poem', text: 'Roses are red' }, q), { kind: 'none' });
  assert.deepEqual(clean({ kind: 'constructor' }, q), { kind: 'none' });
  for (const odd of [null, undefined, 'extra', 5, []]) assert.deepEqual(clean(odd, q), { kind: 'none' });
  assert.deepEqual(clean({ kind: 'extra', loan: '(.*)+$' }, q), { kind: 'extra' });
});

test('service: the examples it learns from follow their own rules, and the app can read them', async () => {
  const { INSTRUCTIONS, KINDS, SCHEMA, TOPICS, clean } = await load();
  const lines = INSTRUCTIONS.split('\n'), examples = lines.flatMap((l, i) => (l.startsWith('{') ? [[lines[i - 1], JSON.parse(l)]] : []));
  assert.ok(examples.length >= Object.keys(KINDS).length);
  for (const [q, a] of examples) {
    assert.deepEqual(clean(a, q), a, q);
    for (const k of Object.keys(a)) assert.ok(SCHEMA.properties[k], `${k} in ${q}`);
    for (const k of ['amount', 'monthly']) if (a[k]) assert.ok(Ask.amount(a[k]) > 0, a[k]);
    if (a.rate) assert.ok(Ask.rate(a.rate) > 0, a.rate);
    if (a.time) assert.ok(Ask.time(a.time, 20000), a.time);
  }
  for (const k of Object.keys(KINDS)) assert.ok(examples.some(([, a]) => a.kind === k), `an example of ${k}`);
  assert.deepEqual(TOPICS, Ask.TOPICS);
  assert.ok(INSTRUCTIONS.length < 5000, 'longer instructions leave fewer free questions a day');
});

test('service: its main file has nothing in it but the service', async () => {
  assert.deepEqual(Object.keys(await import('../../ask/worker.mjs')), ['default'], 'Cloudflare refuses to start with anything else');
});

test('service: asks the AI once, without thinking, and returns what kind of question it is', async () => {
  const { service } = await load(), e = env(said({ kind: 'extra', monthly: '5000' }));
  const res = await service.fetch(post({ question: 'pay 5000 more a month' }), e);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('access-control-allow-origin'), SITE);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await res.json(), { ask: { kind: 'extra', monthly: '5000' } });
  assert.equal(e.calls.length, 1);
  assert.equal(e.calls[0].input.chat_template_kwargs.enable_thinking, false);
  assert.equal(e.calls[0].input.messages.at(-1).content, 'pay 5000 more a month');
  assert.deepEqual(e.keys, ['203.0.113.7']);
});

test('service: reads the answer wherever it is, and copes with one that makes no sense', async () => {
  const { service } = await load(), q = { question: 'when am I done?' }, ask = async (a) => (await (await service.fetch(post(q), env(a))).json()).ask;
  assert.deepEqual(await ask(said('```json\n{"kind":"status","what":"free"}\n```')), { kind: 'status', what: 'free' });
  assert.deepEqual(await ask({ response: { kind: 'status', what: 'free' } }), { kind: 'status', what: 'free' });
  for (const odd of [said('I think you will be done soon'), said('{"kind": "sta'), said(''), {}, null]) assert.deepEqual(await ask(odd), { kind: 'none' });
});

test('service: only for the app, and only questions', async () => {
  const { service, LONGEST } = await load(), e = env(said({ kind: 'none' })), status = async (r) => (await service.fetch(r, e)).status;
  assert.equal(await status(post({ question: 'hi' }, { origin: 'https://example.com' })), 403);
  assert.equal(await status(new Request('https://x.example/', { method: 'GET' })), 403);
  assert.equal(await status(new Request('https://x.example/', { method: 'GET', headers: { origin: SITE } })), 405);
  for (const bad of ['not json', {}, { question: '' }, { question: 5 }, { question: 'a'.repeat(LONGEST + 1) }, 'null']) assert.equal(await status(post(bad)), 400);
  assert.equal(e.calls.length, 0, 'none of these used the allowance');
  const pre = await service.fetch(new Request('https://x.example/', { method: 'OPTIONS', headers: { origin: 'loancalculator://app' } }), e);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'loancalculator://app');
});

test('service: says when to slow down, when the day’s allowance is used up, and when the AI is busy', async () => {
  const { service } = await load(), q = post.bind(null, { question: 'what do I owe?' });
  const slow = env(said({ kind: 'none' }), { allowed: false }), go = async (e, headers) => { const r = await service.fetch(q(headers), e); return [r.status, (await r.json()).error]; };
  assert.deepEqual(await go(slow), [429, 'slow']);
  assert.equal(slow.calls.length, 0);
  assert.deepEqual(await go(env(new Error('3036: You have used up your daily free allocation of 10,000 neurons.'))), [429, 'used-up']);
  assert.deepEqual(await go(env(Object.assign(new Error('AiError'), { code: 3036 }))), [429, 'used-up']);
  assert.deepEqual(await go(env(new Error('3040: Capacity temporarily exceeded, please try again.'))), [503, 'busy']);
  const six = env(said({ kind: 'none' }));
  await go(six, { 'cf-connecting-ip': '2001:db8:1:2:aaaa::1' }); await go(six, { 'cf-connecting-ip': '2001:db8:1:2:bbbb::1' });
  assert.equal(new Set(six.keys).size, 1, 'one home network counts as one person');
});

test('service: keeps nothing, and lets the website and both apps in', () => {
  const dir = path.join(__dirname, '../../ask'), code = ['worker.mjs', 'questions.mjs'].map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
  assert.doesNotMatch(code, /console\.|caches|\.put\(/);
  const config = JSON.parse(fs.readFileSync(path.join(dir, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  assert.equal(config.observability.enabled, false);
  const swift = fs.readFileSync(path.join(__dirname, '../../ios/LoanCalculator/Page/PageFiles.swift'), 'utf8');
  for (const site of [SITE, `${/scheme = "(\w+)"/.exec(swift)[1]}://app`]) assert.ok(config.vars.SITES.split(' ').includes(site), site);
});

test('check: its questions are new to the AI, and the words it wants are in them', async () => {
  const { QUESTIONS, differs } = await import('../../ask/check.mjs');
  const { INSTRUCTIONS, clean } = await import('../../ask/questions.mjs');
  for (const [question, want] of QUESTIONS) {
    assert.ok(!INSTRUCTIONS.includes(question), `${question}: the AI is given the answer`);
    assert.deepEqual(clean(want, question), want, `${question}: the words must be in the question`);
    assert.deepEqual(differs(want, want), [], question);
  }
  assert.equal(new Set(QUESTIONS.map(([q]) => q)).size, QUESTIONS.length);
  assert.deepEqual(differs({ kind: 'finish', time: 'in 4 years' }, { kind: 'finish', time: '4 years' }), [], 'read the same by the app');
  assert.deepEqual(differs({ kind: 'extra', monthly: '700' }, { kind: 'extra', monthly: '7500' }), ['monthly']);
  assert.deepEqual(differs({ kind: 'lump' }, { kind: 'extra', monthly: '7500' }), ['kind', 'monthly']);
});
