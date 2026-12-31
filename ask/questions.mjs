/*
 * What the AI is asked to do with a question, and what is kept of its answer.
 *
 * It only sorts: which kind of question is this, and which words in it are the amount, the rate, the time
 * and the loan. It does no maths and writes no text for people. The app reads the words and works out the
 * answer itself, on the person's device (web/public/js/ask.js).
 */
export const MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const KINDS = {
  extra: 'paying more every month on loans they have. monthly',
  lump: 'paying one extra amount on loans they have, such as a bonus. amount, time',
  finish: 'how much extra to pay to finish loans they have by some time. time',
  rate: 'the bank’s interest rate rising or falling on loans they have. rate, change',
  switch: 'moving a loan they have to another bank with a lower rate. rate',
  order: 'which of their loans to pay off first',
  status: 'what they owe or pay now, as things stand. what',
  emi: 'the EMI of a new loan. amount, rate, time',
  borrow: 'how big a new loan an EMI pays for. monthly, rate, time',
  goal: 'how much to save each month to have an amount later. amount, time, rate',
  grow: 'what an investment or SIP grows to. monthly or amount, time, rate',
  last: 'how long savings last when spending from them. amount, monthly, rate',
  guide: 'how the app works, or what a word means. topic',
  none: 'anything else',
};
export const CHANGES = ['up', 'down', 'to'];
export const WHATS = ['owed', 'free', 'next', 'interest', 'paid'];
export const TOPICS = ['dashboard', 'ask', 'loans', 'strategy', 'emi', 'savings', 'sip', 'goal', 'retire', 'simple', 'saving', 'tips', 'maths'];
const COPIED = ['amount', 'monthly', 'rate', 'time', 'loan'];
export const LONGEST = 300; // letters in a question

export const SCHEMA = {
  type: 'object',
  properties: {
    kind: { type: 'string', enum: Object.keys(KINDS) },
    ...Object.fromEntries(COPIED.map((k) => [k, { type: 'string' }])),
    change: { type: 'string', enum: CHANGES },
    what: { type: 'string', enum: WHATS },
    topic: { type: 'string', enum: TOPICS },
  },
  required: ['kind'],
  additionalProperties: false,
};

const EXAMPLES = [
  ['What if I pay 5,000 extra every month on my home loan?', { kind: 'extra', monthly: '5,000', loan: 'home loan' }],
  ['mujhe 2 lakh bonus mila, loan me daal du to kitna bachega?', { kind: 'lump', amount: '2 lakh' }],
  ['Can I be done by March 2030?', { kind: 'finish', time: 'March 2030' }],
  ['अगर ब्याज दर 0.5% बढ़ जाए तो?', { kind: 'rate', rate: '0.5%', change: 'up' }],
  ['SBI is offering me 8.4% on the car loan, should I move?', { kind: 'switch', rate: '8.4%', loan: 'car loan' }],
  ['Which loan should I close first?', { kind: 'order' }],
  ['મારું લોન ક્યારે પૂરું થશે?', { kind: 'status', what: 'free' }],
  ['How much interest is left?', { kind: 'status', what: 'interest' }],
  ['EMI for 20 lakh at 9% for 15 years', { kind: 'emi', amount: '20 lakh', rate: '9%', time: '15 years' }],
  ['I can pay 30k a month, how big a loan can I take at 8.5% over 20 years?', { kind: 'borrow', monthly: '30k', rate: '8.5%', time: '20 years' }],
  ['10 साल में 1 करोड़ चाहिए, हर महीने कितना बचाऊँ?', { kind: 'goal', amount: '1 करोड़', time: '10 साल' }],
  ['What will a 10000 SIP become in 12 years?', { kind: 'grow', monthly: '10000', time: '12 years' }],
  ['I have 80 lakh, how long can I spend 40,000 a month?', { kind: 'last', amount: '80 lakh', monthly: '40,000' }],
  ['How do you work out the daily interest?', { kind: 'guide', topic: 'maths' }],
  ['Write me a poem', { kind: 'none' }],
];

export const INSTRUCTIONS = `You sort questions for a loan and savings calculator. Questions come in English, Hindi, Gujarati or a mix.
Answer with one JSON object and nothing else. Never answer the question and never work anything out.

kind is one of these, with the fields it can have:
${Object.entries(KINDS).map(([k, v]) => `- ${k}: ${v}`).join('\n')}

Fields:
- amount, monthly, rate, time, loan: copy the words from the question exactly, in the same script. monthly is an amount for every month.
- loan: only if they name one of several loans.
- change: up or down by the rate, or to the rate.
- what: owed (still to repay), free (when it ends), next (next payment or EMI), interest (interest still to pay), paid (paid so far).
- topic: dashboard, ask (this AI), loans, strategy, emi, savings, sip, goal, retire, simple, saving (saving their work, accounts), tips, maths (how it is worked out).
Leave out what the question doesn’t say.

${EXAMPLES.map(([q, a]) => `${q}\n${JSON.stringify(a)}`).join('\n')}`;

/** The same digits, without commas or currency signs: “₹ 5,000” and “५०००” are both 5000. */
const plain = (s) => s.toLowerCase().normalize('NFC')
  .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[૦-૯]/g, (d) => d.charCodeAt(0) - 0xae6)
  .replace(/(?<=\d),(?=\d)|[₹$€£¥]/g, '');

/** Is it in the question? Spaces don't matter, but a number must be whole: 5000 is not in 15000. */
function isIn(question, words) {
  const parts = plain(words).match(/\d+(?:\.\d+)?|[^\s\d]+/g);
  if (!parts) return false;
  const text = parts.map((p) => (/^\d/.test(p) ? `(?<![\\d.])${p}(?!\\.?\\d)` : p.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))).join('\\s*');
  return new RegExp(text).test(plain(question));
}

/**
 * Keeps only what can be trusted: a known kind, known words, and copies of what is in the question.
 * So the AI can’t bring in a number of its own, and nobody can use the service to have it write something.
 */
export function clean(found, question) {
  if (!found || typeof found !== 'object' || !Object.hasOwn(KINDS, found.kind)) return { kind: 'none' };
  const out = { kind: found.kind };
  for (const k of COPIED) {
    const v = typeof found[k] === 'number' ? String(found[k]) : found[k];
    if (typeof v === 'string' && isIn(question, v)) out[k] = v.trim();
  }
  for (const [k, known] of [['change', CHANGES], ['what', WHATS], ['topic', TOPICS]]) if (known.includes(found[k])) out[k] = found[k];
  return out;
}
