/*
 * Ask AI: answers a question about the person's loans and savings.
 *
 * The questions service (ask/) says what kind of question it is and which of its words are the amount, the
 * rate, the time and the loan: { kind: 'extra', monthly: '5,000', loan: 'home loan' }. Everything else happens
 * here, on the device: reading those words, finding the loan, and working out the answer with calc.js.
 * Pure, so it can be tested. app.js sends the question and shows the answer.
 */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./calc.js') : root.Calc;

  /* ------------------------------ Reading the words ------------------------------ */
  const DIGITS = (s) => String(s ?? '').normalize('NFC').toLowerCase()
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[૦-૯]/g, (d) => d.charCodeAt(0) - 0xae6)
    .replace(/(\d),(?=\d)/g, '$1').trim();
  // Numbers people write as words, in English, Hindi and Gujarati, and the last two in English letters.
  const WORDS = {
    0.5: 'half आधा आधी અડધો અડધી aadha', 1.5: 'डेढ़ દોઢ dedh', 2.5: 'ढाई अढाई અઢી dhai',
    1: 'one a an एक એક ek', 2: 'two दो બે do', 3: 'three तीन ત્રણ teen', 4: 'four चार ચાર char', 5: 'five पाँच पांच પાંચ paanch panch',
    6: 'six छह छः છ chhe', 7: 'seven सात સાત saat', 8: 'eight आठ આઠ aath', 9: 'nine नौ નવ nau', 10: 'ten दस દસ das',
    12: 'twelve बारह બાર', 15: 'fifteen पंद्रह પંદર pandrah', 20: 'twenty बीस વીસ bees', 25: 'पच्चीस પચીસ pachees', 30: 'thirty तीस ત્રીસ tees',
    40: 'forty चालीस ચાલીસ chalis', 50: 'fifty पचास પચાસ pachas',
  };
  const UNITS = {
    1e7: 'crores crore cr करोड़ करोड કરોડ karod', 1e5: 'lakhs lakh lacs lac l लाख લાખ', 1e9: 'billion bn',
    1e6: 'million mn m', 1e3: 'thousand k हज़ार हजार હજાર hazaar hazar hajar', 100: 'hundred सौ સો',
  };
  const lookup = (table) => new Map(Object.entries(table).flatMap(([v, words]) => words.normalize('NFC').split(' ').map((w) => [w, +v])));
  const WORD = lookup(WORDS), UNIT = lookup(UNITS);
  const half = (w) => String((WORD.get(w) ?? +w) + 0.5);
  const tokens = (s) => DIGITS(s).replace(/([\p{L}\p{M}\d]+) and a half/gu, (_, w) => half(w)) // two and a half, साढ़े पाँच
    .replace(/(?:साढ़े|साढे|સાડા|saadhe|sadhe) ([\p{L}\p{M}\d]+)/gu, (_, w) => half(w)).match(/\d*\.\d+|\d+|[\p{L}\p{M}]+/gu) ?? [];

  /** “1.5 crore”, “30k”, “5 लाख”, “1 lakh 50 thousand” → a number, or null. */
  function amount(s) {
    let sum = 0, n = null, found = false;
    for (const t of tokens(s)) {
      const v = /^[\d.]/.test(t) ? +t : WORD.get(t);
      if (UNIT.has(t)) { sum += (n ?? 1) * UNIT.get(t); n = null; found = true; }
      else if (v !== undefined && (n === null || /^[\d.]/.test(t))) { n = v; found = true; } // “half a million”: the first one counts
    }
    if (n !== null) sum += n;
    return found && sum > 0 ? sum : null;
  }
  /** “8.5%”, “half a percent”, “25 basis points” → percent, or null. */
  function rate(s) {
    const v = amount(s);
    return v === null ? null : /\bbps\b|basis/.test(DIGITS(s)) ? v / 100 : v;
  }

  const YEAR = /^(y|yr|yrs|year|years|साल|सालों|वर्ष|वर्षों|વર્ષ|વર્ષમાં|વરસ|સાલ|saal|sal|varsh)$/u;
  const MONTH = /^(mo|mth|mths|month|months|महीने|महीना|महीनों|माह|મહિના|મહિનો|મહિનામાં|mahine|mahina|mahino)$/u;
  const word = (re) => re.source.slice(1, -1); // without the ^ and $
  const PERCENT = /\d+(?:\.\d+)?\s*(?:%|per ?cent\b|प्रतिशत|फ़ीसदी|फीसदी|टका|ટકા)/gu;
  const LENGTH = new RegExp(`\\d+(?:\\.\\d+)?\\s*(?:${word(YEAR)}|${word(MONTH)})(?![\\p{L}\\p{M}])(?:\\s*(?:and|और|અને)?\\s*\\d+\\s*${word(MONTH)}(?![\\p{L}\\p{M}]))?`, 'gu');
  const NOT_RETURN = /inflation|prices|step|increas|\btax|महंगाई|महँगाई|टैक्स|મોંઘવારી|ટેક્સ/u;
  const CHOICE = /\d%?\s*(?:or|to|-|–|या|से|કે|થી)\s*\d/u; // “15 or 20 years”, “8-9%”
  /**
   * The AI sometimes leaves out the rate, or how long a new loan is for. If the kind of question needs one,
   * and there is only one in the question, that is it. With none or several, the app asks.
   */
  function fill(ask, question) {
    const said = DIGITS(question);
    if (CHOICE.test(said)) return ask;
    const only = (re) => { const all = said.match(re); return all?.length === 1 ? all[0] : null; };
    const newLoan = ['emi', 'borrow'].includes(ask.kind), growth = ['goal', 'grow', 'last'].includes(ask.kind);
    const percent = (newLoan || ['rate', 'switch'].includes(ask.kind) || (growth && !NOT_RETURN.test(said))) && rate(ask.rate) === null && only(PERCENT);
    const length = newLoan && amount(ask.time) === null && only(LENGTH);
    return percent || length ? { ...ask, ...(percent && { rate: percent }), ...(length && { time: length }) } : ask;
  }

  const NEXT = /^(next|अगले|अगला|આવતા|આવતું|આગામી|agle)$/u;
  const NAMES = [
    'jan january जनवरी જાન્યુઆરી', 'feb february फ़रवरी फरवरी ફેબ્રુઆરી', 'mar march मार्च માર્ચ', 'apr april अप्रैल એપ્રિલ',
    'may मई મે', 'jun june जून જૂન', 'jul july जुलाई જુલાઈ', 'aug august अगस्त ઓગસ્ટ', 'sep sept september सितंबर सितम्बर સપ્ટેમ્બર',
    'oct october अक्टूबर ઓક્ટોબર', 'nov november नवंबर नवम्बर નવેમ્બર', 'dec december दिसंबर दिसम्बर ડિસેમ્બર',
  ].map((l) => l.normalize('NFC').split(' '));
  /**
   * “15 years”, “2 साल 6 महीने”, “by March 2031”, “2030”, “next year” → { months, day }, or null.
   * A year alone means its last month, and a month alone the next one with that name. Days count from 1970.
   */
  function time(s, today) {
    const ts = tokens(s), { y, m } = C.ymd(today);
    let months = 0, n = null, found = false;
    for (const t of ts) {
      const v = /^[\d.]/.test(t) ? +t : NEXT.test(t) ? 1 : WORD.get(t);
      const per = YEAR.test(t) ? 12 : MONTH.test(t) ? 1 : 0;
      if (per && n !== null) { months += n * per; n = null; found = true; } else if (v !== undefined && !per) n = v;
    }
    if (found) { months = Math.round(months); return months > 0 ? { months, day: C.addMonths(today, months) } : null; }
    const name = NAMES.findIndex((names) => ts.some((t) => names.includes(t))) + 1, year = +(ts.find((t) => /^(19|20|21)\d\d$/.test(t)) ?? 0);
    if (!name && !year) return null;
    const day = C.firstOf(year || (name > m ? y : y + 1), name || 12);
    return { months: C.monthsBetween(today, day), day };
  }

  const SAME = [['home', 'house', 'housing', 'ghar', 'घर', 'होम', 'गृह', 'ઘર', 'હોમ'], ['car', 'auto', 'vehicle', 'gaadi', 'कार', 'गाड़ी', 'કાર', 'ગાડી'],
    ['education', 'student', 'study', 'एजुकेशन', 'शिक्षा', 'पढ़ाई', 'એજ્યુકેશન', 'શિક્ષણ', 'ભણતર'], ['personal', 'पर्सनल', 'પર્સનલ'], ['gold', 'sona', 'गोल्ड', 'सोना', 'ગોલ્ડ', 'સોના']]
    .map((l) => l.map((w) => w.normalize('NFC')));
  const SKIP = new Set('loan loans my the on our emi all both every each number no लोन मेरे मेरा मेरी का के की पर કર્જ લોન મારી મારા મારું ની ના પર નો'.normalize('NFC').split(' '));
  /** Which loan the words mean: its place in the list, null for no loan in particular, or -1 if it can't be told. */
  function whichLoan(words, names) {
    const said = tokens(words).filter((t) => !SKIP.has(t));
    if (!said.length) return null;
    const means = (t, name) => name.includes(t) || SAME.some((l) => l.includes(t) && l.some((w) => name.includes(w)));
    const score = names.map((name) => { const ts = tokens(name); return said.filter((t) => means(t, ts)).length; });
    const best = Math.max(...score);
    return best > 0 && score.filter((x) => x === best).length === 1 ? score.indexOf(best) : -1;
  }

  /* ------------------------------ Working it out ------------------------------ */
  const run = (loan, basis, more = {}) => C.dailyLoan({ ...loan, ...more }, { basis });
  const isFirst = (d) => C.ymd(d).d === 1;
  /** The day the next payments are due: always the 1st of a month. */
  const nextPay = (today) => (isFirst(today) ? today : C.nextFirst(today));
  const rateOn = (res, d) => res.periods.flatMap((p) => p.segs).find((s) => d >= s.a && d <= s.b)?.rate ?? res.rate;
  const total = (list, f) => list.reduce((t, x) => t + f(x), 0);
  /** The day the last of it is paid. When a prepayment clears the loan, that is the day itself, not the 1st after it. */
  const endOf = (res) => { const p = res.periods.at(-1); return p.interest < 0.005 && p.payment < 0.005 ? p.from : p.due; };
  const latest = (list) => Math.max(...list.map(endOf));

  /**
   * The same loans with `extra` more paid with every payment from the day `from` on: to one loan (`only`), or
   * to the one with the highest rate, and when that is finished, the next. Every loan that gets it finishes sooner.
   */
  function payMore(loans, basis, extra, from, only = null) {
    const out = loans.map((l) => ({ ...l })), now = loans.map((l) => run(l, basis));
    const order = loans.map((_, i) => i).filter((i) => !now[i].error && now[i].endDue > from && (only === null || i === only))
      .sort((a, b) => rateOn(now[b], from) - rateOn(now[a], from) || now[a].amount - now[b].amount);
    let d = from;
    for (const i of order) {
      const lumps = [];
      for (let k = Math.max(d, isFirst(now[i].start) ? now[i].start : C.nextFirst(now[i].start)); k < now[i].endDue; k = C.nextFirst(k)) lumps.push({ date: C.isoDay(k), amount: extra });
      if (!lumps.length) continue;
      out[i] = { ...loans[i], prepayMode: 'tenure', lumps: [...(loans[i].lumps || []), ...lumps] };
      d = Math.max(d, run(out[i], basis).endDue); // the 1st after the last extra payment it needed
    }
    return out;
  }
  /** What to pay on top each month so that these loans are finished by `day`. */
  function extraToFinish(loans, basis, day, from, only = null) {
    const mine = only === null ? loans : [loans[only]];
    const ends = (x) => latest((only === null ? payMore(loans, basis, x, from) : [payMore(loans, basis, x, from, only)[only]]).map((l) => run(l, basis)));
    let lo = 0, hi = total(mine, (l) => C.balanceAt(run(l, basis), from) || C.num(l.amount));
    for (let k = 0; k < 40 && hi - lo > 0.5; k++) { const mid = (lo + hi) / 2; if (ends(mid) <= day) hi = mid; else lo = mid; }
    return Math.ceil(hi);
  }

  /* ------------------------------ The words of the answers ------------------------------ */
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const T = {
    en: {
      span: (y, m) => [y && plural(y, 'year', 'years'), (m || !y) && plural(m, 'month', 'months')].filter(Boolean).join(' '),
      yourLoans: 'your loans, the highest rate first',
      extra: (a, who) => `${a} more every month on ${who}`, lump: (a, d, who) => `${a} once, on ${d}, on ${who}`,
      saved: 'Interest saved', sooner: (d, t) => `Debt-free on ${d}, ${t} sooner`, sameEnd: (d) => `The end date stays ${d}`,
      asIs: 'Interest as things stand', withIt: 'Interest with this', from: (d) => `Counted from your next payment, on ${d}.`,
      lowersEmi: 'This loan is set to lower the EMI after a prepayment, so it doesn’t end sooner. You can change that in My loans.',
      finish: (d, who) => `Finishing ${who} by ${d}`, allLoans: 'all your loans', needExtra: 'Extra to pay each month', already: (d) => `Nothing extra: you finish on ${d} as things stand`, saves: (a) => `It also saves ${a} in interest`,
      up: (r) => `Rates go up by ${r} from today`, down: (r) => `Rates go down by ${r} from today`, to: (r) => `The rate becomes ${r} today`,
      payChange: 'Change in your monthly payment', payMore: (a) => `and ${a} more interest in all`, payLess: (a) => `and ${a} less interest in all`,
      keepEmi: 'If the EMI stays the same', longer: (t, a) => `${t} longer, ${a} more interest`, shorter: (t, a) => `${t} sooner, ${a} less interest`, noChange: 'This doesn’t change your loans',
      owed: 'Owed today', free: 'Debt-free on', next: (d) => `Next payment, on ${d}`, interest: 'Interest still to pay', interestPaid: 'Interest paid so far', interestAll: 'Interest in all', paid: 'Paid so far', principalPaid: 'Of that, principal', allPaid: 'All paid',
      switch: (who, r) => `Moving ${who} to ${r}`, switchSaves: 'Interest saved, before fees', switchCosts: 'It costs more, by', emiFrom: (a, b) => `The EMI goes from ${a} to ${b}`, fees: (a) => `Worth it only if the new bank’s fees and other charges are less than ${a}.`, notWorth: 'Staying is cheaper, even before fees.',
      first: 'Pay this one first', highest: (r) => `It has the highest rate, ${r}, so each extra payment saves the most here`, onlyOne: 'It’s your only loan', strategyToo: 'Strategy also counts tax and what your savings earn, which can change the order.',
      newLoan: (a, r, t) => `${a} at ${r} for ${t}`, emi: 'EMI', totalInterest: 'Total interest', totalPaid: 'Total paid', borrow: (a, r, t) => `An EMI of ${a} at ${r} for ${t}`, canBorrow: 'You can borrow',
      goal: (a, d) => `${a} by ${d}`, saveMonthly: 'Save each month', startsAt0: (r) => `At ${r} a year, starting from nothing.`, enough: 'Nothing more is needed',
      grow: (m, a, t) => [m && `${m} a month`, a && `${a} today`].filter(Boolean).join(' and ') + `, for ${t}`, growTo: 'Could grow to', putIn: (a) => `from ${a} that you put in`, at: (r) => `At ${r} a year`, notSure: 'Returns go up and down. These are not promises.',
      last: (a, m) => `Spending ${m} a month from ${a}`, lasts: 'Lasts about', forever: 'Over 100 years', rises: (r) => `Your spending goes up ${r} a year with prices.`,
      guide: 'The Guide explains this', noLoans: 'Add a loan in My loans first, then ask again.', example: 'This is about the example loans. Add your own in My loans.',
      which: 'Which loan do you mean?', needAmount: 'How much? Write the amount in digits, such as 5,000 or 2 lakh.', needRate: 'At what rate? Add it to the question, such as 8.5%.', needTime: 'Over what time? Add it to the question, such as 10 years, or by 2030.',
      none: 'I can only answer questions about your loans and savings. Try one of the questions above, or ask in other words.', cantWork: 'Those numbers don’t work together. Check them and ask again.',
      open: (p) => `Open ${p}`, use: (p) => `Use these numbers in ${p}`, add: 'Add it to My loans',
      thinking: 'Working out what you’re asking…', offline: 'Can’t reach the AI. Check your internet connection and try again. The questions above work without it.',
      slow: 'That’s a lot of questions at once. Wait a minute and try again.', usedUp: (at) => `Today’s free AI questions are used up. There are new ones from ${at}. The questions above still work.`,
      busy: 'The AI isn’t answering right now. Try again in a minute. The questions above still work.',
      tries: (a) => [`What if I pay ${a} extra a month?`, 'When will I be debt-free?', 'Which loan should I pay first?', 'What if rates go up by 1%?', 'How much extra to finish in 5 years?'],
    },
    hi: {
      span: (y, m) => [y && `${y} साल`, (m || !y) && `${m} ${m === 1 ? 'महीना' : 'महीने'}`].filter(Boolean).join(' '),
      yourLoans: 'आपके लोन, सबसे ऊँची दर वाला पहले',
      extra: (a, who) => `हर महीने ${a} ज़्यादा: ${who}`, lump: (a, d, who) => `${d} को एक बार ${a}: ${who}`,
      saved: 'ब्याज की बचत', sooner: (d, t) => `${d} को कर्ज़ से मुक्त, ${t} पहले`, sameEnd: (d) => `आख़िरी तारीख़ वही रहेगी, ${d}`,
      asIs: 'अभी के हिसाब से ब्याज', withIt: 'इसके साथ ब्याज', from: (d) => `आपके अगले भुगतान, ${d}, से गिना गया है।`,
      lowersEmi: 'इस लोन में प्रीपेमेंट के बाद EMI घटाना चुना है, इसलिए यह जल्दी ख़त्म नहीं होगा। इसे My loans में बदल सकते हैं।',
      finish: (d, who) => `${d} तक पूरा: ${who}`, allLoans: 'आपके सभी लोन', needExtra: 'हर महीने इतना ज़्यादा दें', already: (d) => `कुछ ज़्यादा देने की ज़रूरत नहीं: अभी के हिसाब से ${d} को पूरा होगा`, saves: (a) => `ब्याज में ${a} की बचत भी होगी`,
      up: (r) => `आज से दरें ${r} बढ़ें`, down: (r) => `आज से दरें ${r} घटें`, to: (r) => `आज से दर ${r} हो जाए`,
      payChange: 'हर महीने के भुगतान में बदलाव', payMore: (a) => `और कुल ${a} ज़्यादा ब्याज`, payLess: (a) => `और कुल ${a} कम ब्याज`,
      keepEmi: 'अगर EMI वही रहे', longer: (t, a) => `${t} ज़्यादा, ${a} ज़्यादा ब्याज`, shorter: (t, a) => `${t} पहले, ${a} कम ब्याज`, noChange: 'इससे आपके लोन में कोई बदलाव नहीं होगा',
      owed: 'आज बकाया', free: 'कर्ज़ से मुक्त', next: (d) => `अगला भुगतान, ${d}`, interest: 'ब्याज जो अभी देना है', interestPaid: 'अब तक दिया ब्याज', interestAll: 'कुल ब्याज', paid: 'अब तक दिया', principalPaid: 'उसमें से मूलधन', allPaid: 'सब चुक गया',
      switch: (who, r) => `${who} को ${r} पर ले जाना`, switchSaves: 'ब्याज की बचत, फ़ीस से पहले', switchCosts: 'इतना ज़्यादा ख़र्च होगा', emiFrom: (a, b) => `EMI ${a} से ${b} हो जाएगी`, fees: (a) => `तभी फ़ायदा है जब नए बैंक की फ़ीस और बाकी ख़र्च ${a} से कम हों।`, notWorth: 'फ़ीस के बिना भी, यहीं रहना सस्ता है।',
      first: 'पहले इसे चुकाएँ', highest: (r) => `इसकी दर सबसे ऊँची है, ${r}, इसलिए हर अतिरिक्त भुगतान यहाँ सबसे ज़्यादा बचाता है`, onlyOne: 'यही आपका एक लोन है', strategyToo: 'Strategy टैक्स और आपकी बचत की कमाई भी गिनता है, जिससे क्रम बदल सकता है।',
      newLoan: (a, r, t) => `${a}, ${r} पर, ${t} के लिए`, emi: 'EMI', totalInterest: 'कुल ब्याज', totalPaid: 'कुल भुगतान', borrow: (a, r, t) => `${a} की EMI, ${r} पर, ${t} के लिए`, canBorrow: 'इतना लोन ले सकते हैं',
      goal: (a, d) => `${d} तक ${a}`, saveMonthly: 'हर महीने बचाएँ', startsAt0: (r) => `साल का ${r} मानकर, शून्य से शुरू करके।`, enough: 'और कुछ नहीं चाहिए',
      grow: (m, a, t) => [m && `हर महीने ${m}`, a && `आज ${a}`].filter(Boolean).join(' और ') + `, ${t} तक`, growTo: 'इतना हो सकता है', putIn: (a) => `आपके लगाए ${a} से`, at: (r) => `साल के ${r} पर`, notSure: 'रिटर्न घटते-बढ़ते हैं। यह कोई वादा नहीं है।',
      last: (a, m) => `${a} में से हर महीने ${m} ख़र्च`, lasts: 'लगभग इतना चलेगा', forever: '100 साल से ज़्यादा', rises: (r) => `महँगाई के साथ आपका ख़र्च हर साल ${r} बढ़ता है।`,
      guide: 'यह Guide में समझाया गया है', noLoans: 'पहले My loans में लोन जोड़ें, फिर पूछें।', example: 'यह उदाहरण वाले लोन के बारे में है। My loans में अपने लोन जोड़ें।',
      which: 'आप किस लोन की बात कर रहे हैं?', needAmount: 'कितनी रकम? अंकों में लिखें, जैसे 5,000 या 2 लाख।', needRate: 'किस दर पर? सवाल में लिखें, जैसे 8.5%।', needTime: 'कितने समय में? सवाल में लिखें, जैसे 10 साल, या 2030 तक।',
      none: 'यहाँ सिर्फ़ आपके लोन और बचत के सवालों के जवाब मिलते हैं। ऊपर का कोई सवाल आज़माएँ, या दूसरे शब्दों में पूछें।', cantWork: 'ये आँकड़े एक साथ ठीक नहीं बैठते। जाँचकर फिर पूछें।',
      open: (p) => `${p} खोलें`, use: (p) => `ये आँकड़े ${p} में डालें`, add: 'My loans में जोड़ें',
      thinking: 'आपका सवाल समझा जा रहा है…', offline: 'AI तक नहीं पहुँच पा रहे। अपना इंटरनेट देखें और फिर कोशिश करें। ऊपर के सवाल इंटरनेट के बिना भी चलते हैं।',
      slow: 'एक साथ बहुत सवाल हो गए। एक मिनट रुककर फिर कोशिश करें।', usedUp: (at) => `आज के मुफ़्त AI सवाल ख़त्म हो गए हैं। नए ${at} से मिलेंगे। ऊपर के सवाल अब भी चलते हैं।`,
      busy: 'AI अभी जवाब नहीं दे रहा। एक मिनट में फिर कोशिश करें। ऊपर के सवाल अब भी चलते हैं।',
      tries: (a) => [`हर महीने ${a} ज़्यादा दूँ तो?`, 'मेरे लोन कब पूरे होंगे?', 'पहले कौन सा लोन चुकाऊँ?', 'दरें 1% बढ़ें तो?', '5 साल में पूरा करने के लिए कितना ज़्यादा दूँ?'],
    },
    gu: {
      span: (y, m) => [y && `${y} વર્ષ`, (m || !y) && `${m} ${m === 1 ? 'મહિનો' : 'મહિના'}`].filter(Boolean).join(' '),
      yourLoans: 'તમારી લોન, સૌથી ઊંચા દરવાળી પહેલાં',
      extra: (a, who) => `દર મહિને ${a} વધારે: ${who}`, lump: (a, d, who) => `${d} ના રોજ એક વાર ${a}: ${who}`,
      saved: 'વ્યાજની બચત', sooner: (d, t) => `${d} ના રોજ દેવામુક્ત, ${t} વહેલા`, sameEnd: (d) => `છેલ્લી તારીખ એ જ રહેશે, ${d}`,
      asIs: 'અત્યારના હિસાબે વ્યાજ', withIt: 'આ સાથે વ્યાજ', from: (d) => `તમારી આગલી ચુકવણી, ${d}, થી ગણ્યું છે.`,
      lowersEmi: 'આ લોનમાં પ્રીપેમેન્ટ પછી EMI ઘટાડવાનું પસંદ કર્યું છે, એટલે તે વહેલી પૂરી નહીં થાય. My loans માં તે બદલી શકો છો.',
      finish: (d, who) => `${d} સુધીમાં પૂરું: ${who}`, allLoans: 'તમારી બધી લોન', needExtra: 'દર મહિને આટલું વધારે ભરો', already: (d) => `વધારે ભરવાની જરૂર નથી: અત્યારના હિસાબે ${d} ના રોજ પૂરું થશે`, saves: (a) => `વ્યાજમાં ${a} ની બચત પણ થશે`,
      up: (r) => `આજથી દર ${r} વધે`, down: (r) => `આજથી દર ${r} ઘટે`, to: (r) => `આજથી દર ${r} થાય`,
      payChange: 'દર મહિનાની ચુકવણીમાં ફેરફાર', payMore: (a) => `અને કુલ ${a} વધારે વ્યાજ`, payLess: (a) => `અને કુલ ${a} ઓછું વ્યાજ`,
      keepEmi: 'જો EMI એ જ રહે', longer: (t, a) => `${t} વધારે, ${a} વધારે વ્યાજ`, shorter: (t, a) => `${t} વહેલા, ${a} ઓછું વ્યાજ`, noChange: 'આનાથી તમારી લોનમાં કોઈ ફેરફાર થતો નથી',
      owed: 'આજે બાકી', free: 'દેવામુક્ત', next: (d) => `આગલી ચુકવણી, ${d}`, interest: 'હજુ ભરવાનું વ્યાજ', interestPaid: 'અત્યાર સુધી ભરેલું વ્યાજ', interestAll: 'કુલ વ્યાજ', paid: 'અત્યાર સુધી ભર્યું', principalPaid: 'તેમાંથી મુદ્દલ', allPaid: 'બધું ભરાઈ ગયું',
      switch: (who, r) => `${who} ને ${r} પર લઈ જવી`, switchSaves: 'વ્યાજની બચત, ફી પહેલાં', switchCosts: 'આટલો વધારે ખર્ચ થશે', emiFrom: (a, b) => `EMI ${a} થી ${b} થશે`, fees: (a) => `નવી બેંકની ફી અને બીજા ખર્ચ ${a} થી ઓછા હોય તો જ ફાયદો છે.`, notWorth: 'ફી વગર પણ, અહીં જ રહેવું સસ્તું છે.',
      first: 'પહેલાં આ ચૂકવો', highest: (r) => `તેનો દર સૌથી ઊંચો છે, ${r}, એટલે દરેક વધારાની ચુકવણી અહીં સૌથી વધુ બચાવે છે`, onlyOne: 'આ તમારી એક જ લોન છે', strategyToo: 'Strategy ટેક્સ અને તમારી બચતની કમાણી પણ ગણે છે, જેથી ક્રમ બદલાઈ શકે.',
      newLoan: (a, r, t) => `${a}, ${r} પર, ${t} માટે`, emi: 'EMI', totalInterest: 'કુલ વ્યાજ', totalPaid: 'કુલ ચુકવણી', borrow: (a, r, t) => `${a} ની EMI, ${r} પર, ${t} માટે`, canBorrow: 'આટલી લોન લઈ શકો',
      goal: (a, d) => `${d} સુધીમાં ${a}`, saveMonthly: 'દર મહિને બચાવો', startsAt0: (r) => `વર્ષે ${r} ગણીને, શૂન્યથી શરૂ કરીને.`, enough: 'વધારે કંઈ જરૂરી નથી',
      grow: (m, a, t) => [m && `દર મહિને ${m}`, a && `આજે ${a}`].filter(Boolean).join(' અને ') + `, ${t} સુધી`, growTo: 'આટલું થઈ શકે', putIn: (a) => `તમે મૂકેલા ${a} માંથી`, at: (r) => `વર્ષે ${r} પર`, notSure: 'રિટર્ન વધઘટ થાય છે. આ કોઈ વચન નથી.',
      last: (a, m) => `${a} માંથી દર મહિને ${m} ખર્ચ`, lasts: 'આશરે આટલું ચાલશે', forever: '100 વર્ષથી વધારે', rises: (r) => `મોંઘવારી સાથે તમારો ખર્ચ દર વર્ષે ${r} વધે છે.`,
      guide: 'Guide માં આ સમજાવ્યું છે', noLoans: 'પહેલાં My loans માં લોન ઉમેરો, પછી પૂછો.', example: 'આ ઉદાહરણની લોન વિશે છે. My loans માં તમારી લોન ઉમેરો.',
      which: 'તમે કઈ લોનની વાત કરો છો?', needAmount: 'કેટલી રકમ? આંકડામાં લખો, જેમ કે 5,000 કે 2 લાખ.', needRate: 'કયા દરે? પ્રશ્નમાં લખો, જેમ કે 8.5%.', needTime: 'કેટલા સમયમાં? પ્રશ્નમાં લખો, જેમ કે 10 વર્ષ, કે 2030 સુધી.',
      none: 'હું ફક્ત તમારી લોન અને બચતના પ્રશ્નોના જવાબ આપી શકું છું. ઉપરનો કોઈ પ્રશ્ન અજમાવો, કે બીજા શબ્દોમાં પૂછો.', cantWork: 'આ આંકડા સાથે બંધબેસતા નથી. તપાસીને ફરી પૂછો.',
      open: (p) => `${p} ખોલો`, use: (p) => `આ આંકડા ${p} માં મૂકો`, add: 'My loans માં ઉમેરો',
      thinking: 'તમારો પ્રશ્ન સમજાઈ રહ્યો છે…', offline: 'AI સુધી પહોંચી શકાતું નથી. તમારું ઇન્ટરનેટ તપાસીને ફરી પ્રયત્ન કરો. ઉપરના પ્રશ્નો ઇન્ટરનેટ વગર પણ ચાલે છે.',
      slow: 'એક સાથે ઘણા પ્રશ્નો થઈ ગયા. એક મિનિટ રાહ જોઈને ફરી પ્રયત્ન કરો.', usedUp: (at) => `આજના મફત AI પ્રશ્નો પૂરા થઈ ગયા છે. નવા ${at} થી મળશે. ઉપરના પ્રશ્નો હજુ ચાલે છે.`,
      busy: 'AI અત્યારે જવાબ આપતું નથી. એક મિનિટમાં ફરી પ્રયત્ન કરો. ઉપરના પ્રશ્નો હજુ ચાલે છે.',
      tries: (a) => [`દર મહિને ${a} વધારે ભરું તો?`, 'મારી લોન ક્યારે પૂરી થશે?', 'પહેલાં કઈ લોન ચૂકવું?', 'દર 1% વધે તો?', '5 વર્ષમાં પૂરું કરવા કેટલું વધારે ભરું?'],
    },
  };
  /** What the ready-made questions (tries) mean, in the same order. They need no AI, so they work without a connection. */
  const TRIES = (extra) => [{ kind: 'extra', monthly: String(extra) }, { kind: 'status', what: 'free' }, { kind: 'order' }, { kind: 'rate', rate: '1%', change: 'up' }, { kind: 'finish', time: '5 years' }];
  /** The language of a question, by its letters. */
  const langOf = (q) => (/[\u0A80-\u0AFF]/.test(q) ? 'gu' : /[\u0900-\u097F]/.test(q) ? 'hi' : 'en');

  /* ------------------------------ The answer ------------------------------ */
  // The order of the sections in guide.js. The service's topics have the same names.
  const TOPICS = ['dashboard', 'ask', 'loans', 'strategy', 'emi', 'savings', 'sip', 'goal', 'retire', 'simple', 'saving', 'tips', 'maths'];

  /**
   * ask: { kind, amount, monthly, rate, time, loan, change, what, topic }, the words as they are in the question.
   * on: {
   *   lang, today (a day number), money(n), date(day), pct(percent),
   *   portfolio, floating: [true…], example (they are the example loans), pick (the loan chosen when asked which),
   *   sip, goal, retire: what is in those calculators, for the returns and prices expected
   * }
   * Returns { heard, label, big, sub, facts: [[label, value, class]], notes, actions }, or { say } with
   * `loans` to choose from when it isn't clear which one is meant.
   */
  function reply(ask, on) {
    const t = T[on.lang] || T.en, { today, money, date, pct } = on;
    const say = (text, more) => ({ say: text, ...more });
    const span = (months) => t.span(Math.floor(months / 12), months % 12);
    const a = amount(ask.amount), m = amount(ask.monthly), r = rate(ask.rate), when = time(ask.time, today);
    const inYears = when && { years: String(Math.floor(when.months / 12)), months: String(when.months % 12) };
    const open = (page, to) => ({ label: t.open(page), go: to }), use = (page, type, inputs) => ({ label: t.use(page), type, inputs });

    const basis = on.portfolio.basis, all = (on.portfolio.loans || []).map((l, idx) => ({ idx, name: (l.name || '').trim() || `Loan ${idx + 1}`, input: l, res: run(l, basis) }));
    const from = nextPay(today), loans = all.filter((l) => !l.res.error && l.res.endDue > today);
    const notes = on.example && ['extra', 'lump', 'finish', 'rate', 'switch', 'order', 'status'].includes(ask.kind) ? [t.example] : [];

    /** One loan, by name; null for all of them. Throws the question back if it isn't clear. */
    const chosen = (must) => {
      if (!loans.length) throw say(all.some((l) => !l.res.error) ? t.allPaid : t.noLoans, { actions: [open('My loans', 'portfolio')] });
      if (loans.length === 1) return loans[0];
      if (on.pick != null) return loans.find((l) => l.idx === on.pick) ?? null;
      const i = ask.loan ? whichLoan(ask.loan, loans.map((l) => l.name)) : null;
      if (i === -1 || (must && i === null)) throw say(t.which, { loans: loans.map(({ idx, name }) => ({ idx, name })) });
      return i === null ? null : loans[i];
    };
    const need = (v, text) => { if (v === null) throw say(text); return v; };
    /** Before and after, for a change to some of the loans. */
    const compare = (heard, after, who, extra) => {
      const now = loans.map((l) => l.res), then = after.map((l) => run(l, basis));
      const was = total(now, (x) => x.totalInterest), is = total(then, (x) => x.totalInterest), mine = loans.indexOf(who);
      const end = who ? endOf(now[mine]) : latest(now), end2 = who ? endOf(then[mine]) : latest(then), less = C.monthsBetween(end2, end);
      return { heard, label: t.saved, big: money(was - is), sub: less > 0 ? t.sooner(date(end2), span(less)) : t.sameEnd(date(end2)), facts: [[t.asIs, money(was)], [t.withIt, money(is), 'pos']], ...extra };
    };

    const kinds = {
      extra() {
        need(m ?? a, t.needAmount);
        const x = m ?? a, who = chosen();
        const after = payMore(loans.map((l) => l.input), basis, x, from, who ? loans.indexOf(who) : null);
        return compare(t.extra(money(x), who ? who.name : t.yourLoans), after, who, { notes: [t.from(date(from)), ...notes], actions: [open('My loans', 'portfolio')] });
      },
      lump() {
        need(a ?? m, t.needAmount);
        const x = a ?? m, who = chosen(true), day = Math.max(when ? when.day : today, who.res.start);
        const after = loans.map((l) => (l === who ? { ...l.input, lumps: [...(l.input.lumps || []), { date: C.isoDay(day), amount: x }] } : l.input));
        return compare(t.lump(money(x), date(day), who.name), after, who, {
          notes: [...(who.res.mode === 'emi' && who.input.prepayMode === 'emi' ? [t.lowersEmi] : []), ...notes],
          actions: [{ label: t.add, lump: { loan: who.idx, date: C.isoDay(day), amount: String(x) } }],
        });
      },
      finish() {
        const who = chosen(), day = need(when, t.needTime).day, end = latest((who ? [who] : loans).map((l) => l.res));
        const heard = t.finish(date(day), who ? who.name : t.allLoans);
        if (day <= from) throw say(t.needTime);
        if (end <= day) return { heard, label: t.needExtra, big: money(0), sub: t.already(date(end)), facts: [], notes, actions: [open('My loans', 'portfolio')] };
        const inputs = loans.map((l) => l.input), only = who ? loans.indexOf(who) : null, x = extraToFinish(inputs, basis, day, from, only);
        const saved = total(loans, (l) => l.res.totalInterest) - total(payMore(inputs, basis, x, from, only), (l) => run(l, basis).totalInterest);
        return { heard, label: t.needExtra, big: money(x), sub: t.saves(money(saved)), facts: [], notes: [t.from(date(from)), ...notes], actions: [open('My loans', 'portfolio'), open('Strategy', 'strategy')] };
      },
      rate() {
        const v = need(r, t.needRate), to = ask.change === 'to', one = chosen(to), who = to || ask.loan || on.pick != null ? one : null;
        const by = to ? v - rateOn(who.res, today) : ask.change === 'down' ? -v : v;
        const s = C.rateShock({ basis, loans: loans.map((l) => l.input) }, by, C.isoDay(today), { floating: loans.map((l) => (who ? l === who : on.floating?.[l.idx] !== false)) });
        const heard = to ? t.to(pct(v)) : by < 0 ? t.down(pct(v)) : t.up(pct(v)), { extraInterest: more, payChange } = s.emi, kept = s.tenure, moved = C.monthsBetween(kept.baseEndDue, kept.endDue);
        const actions = [open('Rate changes', 'portfolio:rates')];
        if (!s.affected) return { heard, label: t.payChange, big: money(0), sub: t.noChange, facts: [], notes, actions };
        return {
          heard: who ? `${heard} · ${who.name}` : heard, label: t.payChange, big: `${payChange < 0 ? '−' : '+'}${money(Math.abs(payChange))}`, sub: more < 0 ? t.payLess(money(-more)) : t.payMore(money(more)),
          facts: [moved !== 0 && [t.keepEmi, (moved > 0 ? t.longer : t.shorter)(span(Math.abs(moved)), money(Math.abs(kept.extraInterest)))]].filter(Boolean), notes, actions,
        };
      },
      switch() {
        const v = need(r, t.needRate), who = chosen(true), day = isFirst(today) && today > who.res.start ? today : C.nextFirst(Math.max(today, who.res.start));
        const x = C.refinance(who.input, { date: C.isoDay(day), rate: v, basis });
        if (x.error) throw say(t.cantWork);
        const good = x.saving > 0.5;
        return {
          heard: t.switch(who.name, pct(v)), label: good ? t.switchSaves : t.switchCosts, big: money(Math.abs(x.saving)), sub: t.emiFrom(money(x.stay.pay), money(x.move.pay)),
          facts: [], notes: [good ? t.fees(money(x.saving)) : t.notWorth, ...notes], actions: [open('Switch lender', 'portfolio:switch')],
        };
      },
      order() {
        chosen();
        const by = loans.map((l) => ({ ...l, r: rateOn(l.res, today) })).sort((x, y) => y.r - x.r || x.res.amount - y.res.amount);
        return { heard: '', label: t.first, big: by[0].name, sub: by.length > 1 ? t.highest(pct(by[0].r)) : t.onlyOne, facts: by.length > 1 ? by.map((l) => [l.name, pct(l.r)]) : [], notes: [t.strategyToo, ...notes], actions: [open('Strategy', 'strategy')] };
      },
      status() {
        const who = chosen(), mine = who ? [who] : loans, what = ask.what ?? 'owed', each = (f) => (mine.length > 1 ? mine.map((l) => [l.name, f(l)]) : []);
        const due = (l) => l.res.periods.find((p) => p.due >= today), done = (l) => l.res.periods.filter((p) => p.due < today), left = (l) => l.res.periods.filter((p) => p.due >= today);
        const interest = (ps) => total(ps, (p) => p.interest - p.added), heard = who && loans.length > 1 ? who.name : '';
        const actions = [open('My loans', 'portfolio')], some = (o) => ({ heard, sub: '', facts: [], notes, actions, ...o });
        if (what === 'free') return some({ label: t.free, big: date(latest(mine.map((l) => l.res))), facts: each((l) => date(endOf(l.res))) });
        if (what === 'next') {
          const day = Math.min(...mine.map((l) => due(l).due)), now = mine.filter((l) => due(l).due === day);
          return some({ label: t.next(date(day)), big: money(total(now, (l) => due(l).payment)), facts: now.length > 1 ? now.map((l) => [l.name, money(due(l).payment)]) : [] });
        }
        const paidInterest = total(mine, (l) => interest(done(l)));
        if (what === 'interest') return some({ label: t.interest, big: money(total(mine, (l) => interest(left(l)))), facts: [[t.interestPaid, money(paidInterest)], [t.interestAll, money(total(mine, (l) => interest(l.res.periods)))]] });
        if (what === 'paid') {
          const principal = total(mine, (l) => total(done(l), (p) => p.principal + p.prepaid));
          return some({ label: t.paid, big: money(principal + paidInterest), facts: [[t.principalPaid, money(principal)], [t.interestPaid, money(paidInterest)]] });
        }
        const owed = (l) => { const p = l.res.periods.find((q) => today >= q.from && today <= q.to); return p ? p.segs.find((s) => today >= s.a && today <= s.b).bal : 0; };
        return some({ label: t.owed, big: money(total(mine, owed)), facts: each((l) => money(owed(l))) });
      },
      emi() {
        const inputs = { solveFor: 'repayment', amount: String(need(a ?? m, t.needAmount)), rate: String(need(r, t.needRate)), ...need(inYears, t.needTime), freq: 'monthly' };
        const x = C.solveLoan(inputs), s = x.error ? null : C.loanSchedule(x);
        if (!s) throw say(t.cantWork);
        return { heard: t.newLoan(money(a ?? m), pct(r), span(when.months)), label: t.emi, big: money(x.repayment), sub: '', facts: [[t.totalInterest, money(s.totalInterest), 'neg'], [t.totalPaid, money((a ?? m) + s.totalInterest)]], notes: [], actions: [use('EMI calculator', 'loan', inputs)] };
      },
      borrow() {
        const inputs = { solveFor: 'amount', repayment: String(need(m ?? a, t.needAmount)), rate: String(need(r, t.needRate)), ...need(inYears, t.needTime), freq: 'monthly' };
        const x = C.solveLoan(inputs);
        if (x.error) throw say(t.cantWork);
        return { heard: t.borrow(money(m ?? a), pct(r), span(when.months)), label: t.canBorrow, big: money(x.amount), sub: '', facts: [[t.totalInterest, money(C.loanSchedule(x).totalInterest), 'neg']], notes: [], actions: [use('EMI calculator', 'loan', inputs)] };
      },
      goal() {
        const inputs = { target: String(need(a ?? m, t.needAmount)), date: C.isoDay(need(when, t.needTime).day), initial: '0', rate: String(r ?? C.num(on.goal?.rate)), inflation: '0', stepPct: '0' };
        const x = C.goal({ ...inputs, from: today });
        if (x.error) throw say(x.error === 'date' ? t.needTime : t.cantWork);
        return { heard: t.goal(money(a ?? m), date(when.day)), label: t.saveMonthly, big: money(x.monthly), sub: t.putIn(money(x.saved)), facts: [], notes: [t.startsAt0(pct(+inputs.rate))], actions: [use('Goal planner', 'goal', inputs)] };
      },
      grow() {
        if (m === null) need(a, t.needAmount);
        const rates = r === null ? { low: on.sip?.low, mid: on.sip?.mid, high: on.sip?.high } : { low: r, mid: r, high: r };
        const inputs = { monthly: String(m ?? 0), initial: String(a ?? 0), years: String(need(when, t.needTime).months / 12), stepPct: '0', low: String(rates.low ?? 5), mid: String(rates.mid ?? 10), high: String(rates.high ?? 15) };
        const x = C.sip(inputs);
        if (x.error) throw say(t.cantWork);
        return {
          heard: t.grow(m && money(m), a && money(a), span(when.months)), label: t.growTo, big: money(x.mid.value), sub: t.putIn(money(x.invested)),
          facts: r === null ? [x.low, x.mid, x.high].map((c) => [t.at(pct(c.rate)), money(c.value)]) : [[t.at(pct(r)), money(x.mid.value)]], notes: [t.notSure], actions: [use('SIP returns', 'sip', inputs)],
        };
      },
      last() {
        const base = on.retire || {}, inputs = { ...base, ask: 'last', corpus: String(need(a, t.needAmount)), spend: String(need(m, t.needAmount)), shock: '0', ...(r === null ? {} : { low: String(r), mid: String(r), high: String(r) }) };
        const x = C.retire(inputs), long = (v) => (v === null ? t.forever : span(v));
        if (x.error) throw say(t.cantWork);
        return {
          heard: t.last(money(a), money(m)), label: t.lasts, big: long(x.mid.value), sub: x.inflation > 0 ? t.rises(pct(x.inflation)) : '',
          facts: r === null ? [x.low, x.mid, x.high].map((c) => [t.at(pct(c.rate)), long(c.value)]) : [], notes: [t.notSure], actions: [use('Retirement', 'retire', inputs)],
        };
      },
      guide() {
        const i = TOPICS.indexOf(ask.topic);
        if (i < 0) return say(t.none);
        return { heard: '', label: t.guide, big: on.guide?.[i] ?? 'Guide', sub: '', facts: [], notes: [], actions: [{ label: t.open('Guide'), guide: i }] };
      },
    };
    if (!Object.hasOwn(kinds, ask.kind)) return say(t.none);
    try { return kinds[ask.kind](); } catch (e) { if (e && e.say) return e; throw e; }
  }

  const api = { reply, fill, endOf, amount, rate, time, whichLoan, langOf, payMore, extraToFinish, T, TRIES, TOPICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ask = api;
})(typeof window !== 'undefined' ? window : globalThis);
