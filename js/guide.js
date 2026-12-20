/*
 * In-app guide in English, Gujarati and Hindi. Button and tab names stay in English
 * in every language so people can match them to what they see on screen.
 */
(function (root) {
  'use strict';
  const GUIDE = {
    en: {
      title: 'How to use',
      lead: 'Pick a tab at the top and type your numbers. Results update as you type.',
      sections: [
        {
          ico: '🏠', title: 'My loans',
          items: [
            'Add each loan: amount, rate, months and start date.',
            'Interest is charged <b>every day</b>, counting the start date, and paid on the <b>1st of each month</b> for the month before. A 31-day month costs more than a 28-day one.',
            'Choose how you pay: <b>Interest only</b> (principal at the end) or <b>Principal + interest</b> (EMI). The <b>Interest only or EMI?</b> card compares both.',
            'Under <b>Prepayments &amp; rate changes</b>: pay an extra amount on any date to cut the principal, or set a new rate from a date.',
            'With several loans, each 1st shows the total for all of them. The <b>Daily</b> view lists every day’s interest.',
          ],
          example: '₹8,00,000 at 8.45% from 14 Nov → <b>1 Dec</b>: 17 days of interest (₹3,148). <b>1 Jan</b>: all 31 days of December. If the rate becomes 8.95% on 20 Dec, the 1 Jan payment is 19 days at 8.45% + 12 days at 8.95%.',
        },
        {
          ico: '🧾', title: 'Loan / EMI',
          items: [
            'Choose what to work out: EMI, loan amount, rate or term.',
            'Extra repayments and an offset balance show the interest and time you save.',
            'Rate changes, an interest-only period and fees are under the <b>+</b> options.',
          ],
        },
        {
          ico: '🌱', title: 'Savings',
          items: [
            'Enter a starting amount, rate and time, then add regular deposits (or withdrawals with a minus sign).',
            'Pick how often interest is added, from daily to yearly.',
            'Add one-off lump sums at any point.',
          ],
        },
        {
          ico: '➗', title: 'Simple interest',
          items: ['Interest = Principal × Rate × Time, shown per year, month and day.'],
        },
        {
          ico: '💾', title: 'Saving your work',
          items: [
            '<b>Sign in</b> (top right) with your email and a password. New accounts confirm their email first. Tap the 👁 to see the password you typed.',
            '<b>Save</b> asks for a name. Signed in, it goes to your account. As a guest it is <b>temporary</b> and disappears when you close the tab, so create a free account to keep it.',
            'Open it from <b>Saved</b>, change anything, then <b>Save changes</b>, or <b>Save as new</b> to keep both.',
            '<b>Copy link</b> shares all the inputs. <b>Export CSV</b> and <b>Print / PDF</b> give you the schedule.',
          ],
        },
        {
          ico: '💡', title: 'Tips',
          items: [
            'Change the currency and light/dark theme at the top. ₹ amounts use lakh and crore commas.',
            'Install it from your browser menu (“Install app” or “Add to Home screen”). It works offline.',
          ],
        },
        {
          ico: '📐', title: 'How it’s worked out',
          formulas: ['Daily interest = balance × rate ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), where r = yearly rate ÷ 12'],
        },
      ],
      disclaimer: 'Estimates for guidance only, not financial advice. Your bank may round or count days differently.',
    },

    gu: {
      title: 'કેવી રીતે વાપરવું',
      lead: 'ઉપરથી એક ટેબ પસંદ કરો અને તમારા આંકડા લખો. પરિણામ તરત જ બદલાય છે.',
      sections: [
        {
          ico: '🏠', title: 'My loans (મારી લોન)',
          items: [
            'દરેક લોન ઉમેરો: રકમ, વ્યાજદર, મહિના અને શરૂઆતની તારીખ.',
            'વ્યાજ <b>દરરોજ</b> લાગે છે, શરૂઆતના દિવસ સહિત, અને <b>દર મહિનાની 1 તારીખે</b> પાછલા મહિનાનું ચૂકવાય છે. 31 દિવસનો મહિનો 28 દિવસના મહિના કરતાં મોંઘો પડે છે.',
            'ચૂકવણીની રીત પસંદ કરો: <b>Interest only</b> (માત્ર વ્યાજ, મુદ્દલ છેલ્લે) અથવા <b>Principal + interest</b> (EMI). <b>Interest only or EMI?</b> કાર્ડ બંનેની સરખામણી કરે છે.',
            '<b>Prepayments &amp; rate changes</b> માં: કોઈપણ તારીખે વધારાની રકમ ભરી મુદ્દલ ઘટાડો, અથવા કોઈ તારીખથી નવો વ્યાજદર મૂકો.',
            'એકથી વધુ લોન હોય તો દર 1 તારીખે બધાનો કુલ સરવાળો દેખાય છે. <b>Daily</b> વ્યૂમાં દરેક દિવસનું વ્યાજ દેખાય છે.',
          ],
          example: '₹8,00,000, 8.45%, 14 નવેમ્બરથી → <b>1 ડિસેમ્બર</b>: 17 દિવસનું વ્યાજ (₹3,148). <b>1 જાન્યુઆરી</b>: ડિસેમ્બરના પૂરા 31 દિવસ. જો 20 ડિસેમ્બરથી દર 8.95% થાય, તો 1 જાન્યુઆરીની ચુકવણીમાં 19 દિવસ 8.45% અને 12 દિવસ 8.95% પર ગણાય.',
        },
        {
          ico: '🧾', title: 'Loan / EMI',
          items: [
            'શું ગણવું છે તે પસંદ કરો: EMI, લોનની રકમ, વ્યાજદર કે મુદત.',
            'વધારાની ચુકવણી અને ઑફસેટ બેલેન્સથી કેટલું વ્યાજ અને સમય બચે છે તે દેખાય છે.',
            'વ્યાજદર ફેરફાર, માત્ર-વ્યાજનો સમયગાળો અને ફી <b>+</b> વિકલ્પોમાં છે.',
          ],
        },
        {
          ico: '🌱', title: 'Savings (બચત)',
          items: [
            'શરૂઆતની રકમ, વ્યાજદર અને સમય લખો, પછી નિયમિત જમા ઉમેરો (ઉપાડ માટે માઇનસ ચિહ્ન).',
            'વ્યાજ કેટલી વાર ઉમેરાય તે પસંદ કરો: દૈનિકથી વાર્ષિક.',
            'કોઈપણ સમયે એકસામટી રકમ ઉમેરો.',
          ],
        },
        {
          ico: '➗', title: 'Simple interest (સાદું વ્યાજ)',
          items: ['વ્યાજ = મુદ્દલ × દર × સમય. વર્ષ, મહિના અને દિવસ દીઠ વ્યાજ બતાવે છે.'],
        },
        {
          ico: '💾', title: 'તમારું કામ સાચવો',
          items: [
            'ઉપર જમણે <b>Sign in</b>: ઇમેઇલ અને પાસવર્ડથી. નવું ખાતું ખોલ્યા પછી ઇમેઇલની લિંકથી પુષ્ટિ કરો. લખેલો પાસવર્ડ જોવા 👁 પર ટૅપ કરો.',
            '<b>Save</b> નામ પૂછે છે. Sign in હોય તો ખાતામાં સચવાય છે. ગેસ્ટ તરીકેનું સેવ <b>કામચલાઉ</b> છે અને ટેબ બંધ કરતાં જ ભૂંસાઈ જાય છે, એટલે કાયમ રાખવા મફત ખાતું બનાવો.',
            '<b>Saved</b> માંથી ખોલો, ફેરફાર કરો, પછી <b>Save changes</b>, અથવા બંને રાખવા <b>Save as new</b>.',
            '<b>Copy link</b> થી બધી વિગતો શેર થાય છે. <b>Export CSV</b> અને <b>Print / PDF</b> થી કોષ્ટક મળે છે.',
          ],
        },
        {
          ico: '💡', title: 'ટિપ્સ',
          items: [
            'ઉપરથી ચલણ (currency) અને લાઇટ/ડાર્ક થીમ બદલો. ₹ની રકમ લાખ/કરોડ પ્રમાણે અલ્પવિરામ સાથે દેખાય છે.',
            'બ્રાઉઝર મેનુમાંથી ઇન્સ્ટોલ કરો (“Install app” અથવા “Add to Home screen”). ઇન્ટરનેટ વગર પણ ચાલે છે.',
          ],
        },
        {
          ico: '📐', title: 'ગણતરી કેવી રીતે થાય છે',
          formulas: ['દૈનિક વ્યાજ = બાકી રકમ × દર ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), જ્યાં r = વાર્ષિક દર ÷ 12'],
        },
      ],
      disclaimer: 'આ માત્ર અંદાજ છે, નાણાકીય સલાહ નથી. તમારી બેંક રાઉન્ડિંગ કે દિવસોની ગણતરી અલગ રીતે કરી શકે છે.',
    },

    hi: {
      title: 'कैसे इस्तेमाल करें',
      lead: 'ऊपर से कोई टैब चुनें और अपने आँकड़े लिखें। नतीजे तुरंत बदलते हैं।',
      sections: [
        {
          ico: '🏠', title: 'My loans (मेरे लोन)',
          items: [
            'हर लोन जोड़ें: रकम, ब्याज दर, महीने और शुरू होने की तारीख़।',
            'ब्याज <b>रोज़</b> लगता है, शुरू वाले दिन समेत, और <b>हर महीने की 1 तारीख़</b> को पिछले महीने का चुकाया जाता है। 31 दिन का महीना 28 दिन वाले से महँगा पड़ता है।',
            'भुगतान का तरीका चुनें: <b>Interest only</b> (सिर्फ़ ब्याज, मूलधन आख़िर में) या <b>Principal + interest</b> (EMI)। <b>Interest only or EMI?</b> कार्ड दोनों की तुलना करता है।',
            '<b>Prepayments &amp; rate changes</b> में: किसी भी तारीख़ को अतिरिक्त रकम देकर मूलधन घटाएँ, या किसी तारीख़ से नई ब्याज दर डालें।',
            'कई लोन हों तो हर 1 तारीख़ को सबका कुल जोड़ दिखता है। <b>Daily</b> व्यू में हर दिन का ब्याज दिखता है।',
          ],
          example: '₹8,00,000, 8.45%, 14 नवंबर से → <b>1 दिसंबर</b>: 17 दिन का ब्याज (₹3,148)। <b>1 जनवरी</b>: दिसंबर के पूरे 31 दिन। अगर 20 दिसंबर से दर 8.95% हो जाए, तो 1 जनवरी की किस्त में 19 दिन 8.45% और 12 दिन 8.95% पर गिने जाते हैं।',
        },
        {
          ico: '🧾', title: 'Loan / EMI',
          items: [
            'क्या निकालना है चुनें: EMI, लोन की रकम, ब्याज दर या अवधि।',
            'अतिरिक्त भुगतान और ऑफ़सेट बैलेंस से कितना ब्याज और समय बचता है, यह दिखता है।',
            'ब्याज दर में बदलाव, सिर्फ़-ब्याज अवधि और शुल्क <b>+</b> विकल्पों में हैं।',
          ],
        },
        {
          ico: '🌱', title: 'Savings (बचत)',
          items: [
            'शुरुआती रकम, ब्याज दर और समय लिखें, फिर नियमित जमा जोड़ें (निकासी के लिए माइनस चिह्न)।',
            'ब्याज कितनी बार जुड़े, चुनें: रोज़ से सालाना तक।',
            'किसी भी समय एकमुश्त रकम जोड़ें।',
          ],
        },
        {
          ico: '➗', title: 'Simple interest (साधारण ब्याज)',
          items: ['ब्याज = मूलधन × दर × समय। साल, महीने और दिन के हिसाब से ब्याज दिखाता है।'],
        },
        {
          ico: '💾', title: 'अपना काम सहेजें',
          items: [
            'ऊपर दाईं ओर <b>Sign in</b>: ईमेल और पासवर्ड से। नया खाता बनाने के बाद ईमेल के लिंक से पुष्टि करें। लिखा हुआ पासवर्ड देखने के लिए 👁 पर टैप करें।',
            '<b>Save</b> नाम पूछता है। Sign in हों तो खाते में सहेजा जाता है। गेस्ट के तौर पर सेव <b>अस्थायी</b> है और टैब बंद करते ही मिट जाता है, इसलिए हमेशा रखने के लिए मुफ़्त खाता बनाएँ।',
            '<b>Saved</b> से खोलें, बदलाव करें, फिर <b>Save changes</b>, या दोनों रखने के लिए <b>Save as new</b>।',
            '<b>Copy link</b> से सारी जानकारी शेयर होती है। <b>Export CSV</b> और <b>Print / PDF</b> से तालिका मिलती है।',
          ],
        },
        {
          ico: '💡', title: 'सुझाव',
          items: [
            'ऊपर से मुद्रा (currency) और लाइट/डार्क थीम बदलें। ₹ की रकम लाख/करोड़ के हिसाब से कॉमा के साथ दिखती है।',
            'ब्राउज़र मेन्यू से इंस्टॉल करें (“Install app” या “Add to Home screen”)। इंटरनेट के बिना भी चलता है।',
          ],
        },
        {
          ico: '📐', title: 'हिसाब कैसे होता है',
          formulas: ['रोज़ का ब्याज = बकाया रकम × दर ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), जहाँ r = सालाना दर ÷ 12'],
        },
      ],
      disclaimer: 'ये सिर्फ़ अनुमान हैं, वित्तीय सलाह नहीं। आपका बैंक राउंडिंग या दिनों की गिनती अलग तरह से कर सकता है।',
    },
  };

  /** Guide HTML for one language (content above is static and trusted). */
  function renderGuide(lang) {
    const g = GUIDE[lang] || GUIDE.en;
    const secs = g.sections.map((s) => `
      <section class="guide-sec">
        <h3><span class="ico" aria-hidden="true">${s.ico}</span>${s.title}</h3>
        ${s.items ? `<ul>${s.items.map((i) => `<li>${i}</li>`).join('')}</ul>` : ''}
        ${s.example ? `<p class="example">${s.example}</p>` : ''}
        ${s.formulas ? s.formulas.map((f) => `<p class="formula">${f}</p>`).join('') : ''}
      </section>`).join('');
    return { title: g.title, html: `<p class="guide-lead">${g.lead}</p>${secs}<p class="disclaimer">${g.disclaimer}</p>` };
  }

  const api = { GUIDE, renderGuide, LANGS: Object.keys(GUIDE) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Guide = api;
})(typeof window !== 'undefined' ? window : globalThis);
