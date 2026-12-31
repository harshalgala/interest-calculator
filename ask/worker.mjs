/*
 * The questions service: a Cloudflare Worker that passes a question to an open AI model (Gemma 4) on
 * Workers AI and returns what kind of question it is. See “Asking a question” in docs/ARCHITECTURE.md.
 *
 *   POST { question }   →   { ask: { kind, … } }  or  { error }
 *
 * Nothing is stored or logged: don't add console.log here, or a cache.
 */
import { INSTRUCTIONS, LONGEST, MODEL, SCHEMA, clean } from './questions.mjs';

/** One person: an address, or for IPv6 the network it is in, as one person has very many of those. */
function person(request) {
  const ip = request.headers.get('cf-connecting-ip') ?? '';
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
}

/** The JSON in the model's answer, wherever it put it. */
function read(answer) {
  const said = answer?.choices?.[0]?.message?.content ?? answer?.response;
  if (typeof said !== 'string') return said;
  try { return JSON.parse(said.slice(said.indexOf('{'), said.lastIndexOf('}') + 1)); } catch { return null; }
}

export default {
  async fetch(request, env) {
    const site = request.headers.get('origin') ?? '';
    if (!env.SITES.split(' ').includes(site)) return Response.json({ error: 'site' }, { status: 403 });
    const headers = {
      'access-control-allow-origin': site, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type',
      'access-control-max-age': '86400', 'cache-control': 'no-store', vary: 'origin',
    };
    const reply = (body, status = 200) => Response.json(body, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply({ error: 'question' }, 405);

    if (!(await env.LIMIT.limit({ key: person(request) })).success) return reply({ error: 'slow' }, 429);
    let question;
    try { question = (await request.json()).question; } catch { /* not JSON */ }
    if (typeof question !== 'string' || !question.trim() || question.length > LONGEST) return reply({ error: 'question' }, 400);

    try {
      const answer = await env.AI.run(MODEL, {
        messages: [{ role: 'system', content: INSTRUCTIONS }, { role: 'user', content: question }],
        response_format: { type: 'json_schema', json_schema: { name: 'question', schema: SCHEMA } },
        chat_template_kwargs: { enable_thinking: false }, // it is on unless asked, and would use up the allowance
        temperature: 0,
        max_completion_tokens: 200,
      });
      return reply({ ask: clean(read(answer), question) });
    } catch (e) {
      // 3036: the free units for today are used up. They start again at midnight UTC.
      const usedUp = /\b3036\b|daily free allocation/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`);
      return usedUp ? reply({ error: 'used-up' }, 429) : reply({ error: 'busy' }, 503);
    }
  },
};
