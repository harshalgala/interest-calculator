/*
 * Step-by-step tour of the whole app, in English, Gujarati and Hindi. It opens each page,
 * highlights one part at a time and explains it. It never changes the user's numbers.
 * Button and page names stay in English in every language, as in guide.js.
 * app.js decides when to show it and remembers that it was finished or skipped.
 */
(function (root) {
  'use strict';

  // In order. target: what to highlight. menu: show the menu. view: a section of My loans. open: a <details> to unfold while the step shows.
  // site: only on the website, not inside the Android and iPhone apps. ask: only when Ask AI is set up.
  const STEPS = [
    { id: 'menu', tab: 'dashboard', menu: true, target: '.menu-list' },
    { id: 'dash', tab: 'dashboard', target: '.dash-loans' },
    { id: 'report', tab: 'dashboard', target: '#dashReport' },
    { id: 'ask', tab: 'ask', target: '#askForm', ask: true },
    { id: 'loans', tab: 'portfolio', target: '#pf-loans [data-loan]' },
    { id: 'letter', tab: 'portfolio', target: '#pf-letter' },
    { id: 'prepay', tab: 'portfolio', target: '#pf-loans [data-more]', open: true },
    { id: 'stepup', tab: 'portfolio', target: '#pf-loans [data-more-plan]', open: true },
    { id: 'next', tab: 'portfolio', view: 'overview', target: '#panel-portfolio .hero' },
    { id: 'views', tab: 'portfolio', view: 'overview', target: '#panel-portfolio .views' },
    { id: 'compare', tab: 'portfolio', view: 'overview', target: '#panel-portfolio [data-compare]' },
    { id: 'remind', tab: 'portfolio', view: 'remind', target: '#pf-remind' },
    { id: 'loantax', tab: 'portfolio', view: 'tax', target: '#pf-tax' },
    { id: 'shock', tab: 'portfolio', view: 'rates', target: '#pf-shock' },
    { id: 'refi', tab: 'portfolio', view: 'switch', target: '#pf-refi' },
    { id: 'schedule', tab: 'portfolio', view: 'schedule', target: '#panel-portfolio .results > .table-card:has([data-table])' },
    { id: 'assets', tab: 'strategy', target: '#st-items' },
    { id: 'tax', tab: 'strategy', target: '#form-strategy .field:has([name="taxCountry"])' },
    { id: 'plan', tab: 'strategy', target: '#panel-strategy .card:has(> #st-actions)' },
    { id: 'ways', tab: 'strategy', target: '#panel-strategy .card:has(#st-scen)' },
    { id: 'emi', tab: 'loan', target: '#form-loan' },
    { id: 'savings', tab: 'compound', target: '#form-compound' },
    { id: 'today', tab: 'compound', target: '#panel-compound [data-real]' },
    { id: 'sip', tab: 'sip', target: '#form-sip' },
    { id: 'goal', tab: 'goal', target: '#form-goal' },
    { id: 'retire', tab: 'retire', target: '#form-retire' },
    { id: 'simple', tab: 'simple', target: '#form-simple' },
    { id: 'save', tab: 'portfolio', target: '#panel-portfolio [data-actions]' },
    { id: 'saved', tab: 'saved', target: '#panel-saved .card:not([hidden])' },
    { id: 'settings', tab: 'portfolio', menu: true, target: '.menu-more' },
    { id: 'apps', tab: 'apps', target: '.apps-phones > .card', site: true },
    { id: 'guide', tab: 'guide', target: '.guide-top' },
  ];

  const TEXT = {
    en: {
      welcome: 'Welcome! Shall we show you around?',
      intro: 'A short tour of every feature, one step at a time. The numbers you’ll see are only examples. You can skip now and take the tour later from the <b>☰</b> menu or the <b>Guide</b>.',
      start: 'Show me around', skip: 'Skip', skipTour: 'Skip tour', next: 'Next', back: 'Back', done: 'Finish',
      signin: 'Already have an account? Sign in', of: (n, t) => `Step ${n} of ${t}`,
      steps: {
        menu: ['Everything is in this menu', 'The <b>☰</b> button at the top left shows and hides it. The <b>Dashboard</b> sums everything up, and each of the others is its own calculator. <b>My loans</b> and <b>Strategy</b> work together; the others stand alone. Results update as you type.'],
        dash: ['Your dashboard', 'What you pay next, what you owe and how your plans are doing, all in one place. Each card opens the calculator behind it.'],
        report: ['One page to share', '<b>Summary PDF</b> puts your loans and your payoff plan on one page. Download it or send it to family, your bank or an adviser.'],
        ask: ['Just ask', 'Type a question in your own words, in English, हिन्दी or ગુજરાતી: <b>What if I pay 5,000 extra a month?</b> The AI works out what you’re asking, and this app does the maths on your device. Your loans aren’t sent.'],
        loans: ['Add your loans', 'Enter the amount, yearly rate, months and start date. Choose <b>Interest only</b> or <b>Principal + interest</b> (EMI). Use <b>+ Add another loan</b> for more.'],
        letter: ['Have your bank’s letter?', 'Choose its PDF, a scan or a photo, and the loan is filled in for you to check. It’s read on your device; nothing is uploaded.'],
        prepay: ['Prepayments and rate changes', 'Paying something extra, or did the bank change your rate? Add it here with its date.'],
        stepup: ['Step-up EMI and payment break', 'Let the EMI rise a little each year, or start with a break of a few months, as on many education loans.'],
        next: ['Your next payment', 'What you pay on the next 1st, for all your loans together. Interest is charged every day and paid on the 1st for the month before.'],
        views: ['More about your loans', 'These buttons open the other parts of <b>My loans</b>: the schedule, tax, rate changes, switching lender and reminders.'],
        compare: ['Interest only or EMI?', 'Both ways of paying, side by side for each loan, so you can see what each one costs in total.'],
        remind: ['Payment reminders', 'Turn on <b>Remind me</b> to put each payment in your phone or computer calendar. You choose the date, the time and how many.'],
        loantax: ['Tax on your loans', 'The tax each loan can save you, year by year, for India or the US. It uses the tax details you enter in <b>Strategy</b>.'],
        shock: ['What if rates change?', 'Move the slider to see what a rise or cut does to your EMI, or to how long you pay.'],
        refi: ['Switch lender?', 'Compare moving a loan to a lower rate with staying. It counts the fees and shows when they are paid back.'],
        schedule: ['The full schedule', 'Every payment, by month, by year or day by day. The charts above it show the same figures.'],
        assets: ['Strategy: what you have', 'List your savings, deposits, investments and any bonus coming. Strategy works out how to use them to clear your loans sooner.'],
        tax: ['Add your tax details', 'Pick India or the United States to compare every loan and investment after tax, or <b>Skip</b> to leave tax out.'],
        plan: ['What to do, step by step', 'Your plan in date order, with what each step saves. One button adds the prepayments to <b>My loans</b>.'],
        ways: ['Three ways compared', 'Carry on as now, follow the plan, or invest the money instead: see the interest and what you’re worth each way.'],
        emi: ['EMI calculator', 'A quick calculator for one loan. Under <b>Calculate</b>, choose what to find: the repayment, the amount, the rate or the term.'],
        savings: ['Savings', 'See how money grows with compound interest, regular deposits or withdrawals, and one-off lump sums.'],
        today: ['Today’s money', 'Prices rise, so money buys less later. Turn on <b>Show in today’s money</b> to see what future amounts are really worth. It works in every calculator, and never changes what you have to pay.'],
        sip: ['SIP returns', 'Investing every month in a mutual fund? Enter the amount and three yearly returns, <b>Pessimistic</b>, <b>Expected</b> and <b>Optimistic</b>, and see the range it could grow to.'],
        goal: ['Goal planner', 'Savings the other way round: enter the amount you want, the date and what you have, and see how much to save each month, with inflation counted.'],
        retire: ['Retirement', 'Living off your savings. Choose a question: how long the money will last, how much you can take out each month, or how much you need to stop working. You see it at three returns.'],
        simple: ['Simple interest', 'Principal × rate × time, for a quick check. It also shows what compounding would give.'],
        save: ['Save, share or print', 'Keep a calculation under a name, copy a link to share it, export it as CSV or print it. <b>Reset</b> brings the example numbers back.'],
        saved: ['Your saved calculations', 'Open, change or delete them here. If accounts are on, sign in to keep them on every device; a guest’s saves go when the tab is closed, or stay on this phone only in the apps and from the Home Screen.'],
        settings: ['Also in the menu', 'Open <b>Saved</b> or the <b>Guide</b>, take this tour again, or change the <b>currency</b> and the light or dark theme.'],
        apps: ['On your phone too', '<b>Get the app</b> has the steps for Android and for iPhone. It opens from its own icon and works without a connection.'],
        guide: ['That’s everything', 'The <b>Guide</b> explains each feature in English, ગુજરાતી and हिन्दी. <b>Take the tour</b> is here too, whenever you want it. Now put in your own numbers.'],
      },
    },
    gu: {
      welcome: 'સ્વાગત છે! બધું બતાવીએ?',
      intro: 'દરેક સુવિધાની ટૂંકી ઓળખ, એક પછી એક. દેખાતા આંકડા માત્ર ઉદાહરણ છે. હમણાં છોડી દો તો પણ પછી <b>☰</b> મેનૂ અથવા <b>Guide</b> માંથી જોઈ શકો છો.',
      start: 'બતાવો', skip: 'છોડી દો', skipTour: 'ટૂર છોડો', next: 'આગળ', back: 'પાછળ', done: 'પૂરું',
      signin: 'એકાઉન્ટ છે? Sign in કરો', of: (n, t) => `પગલું ${n} / ${t}`,
      steps: {
        menu: ['બધું આ મેનૂમાં છે', 'ઉપર ડાબે <b>☰</b> બટન તેને ખોલે અને બંધ કરે છે. <b>Dashboard</b> બધાનો સાર બતાવે છે, અને બાકીનું દરેક એક અલગ કેલ્ક્યુલેટર છે. <b>My loans</b> અને <b>Strategy</b> સાથે કામ કરે છે; બાકીના અલગ છે. તમે લખો તેમ પરિણામ બદલાય છે.'],
        dash: ['તમારું ડેશબોર્ડ', 'હવે કેટલું ભરવાનું છે, કેટલું બાકી છે અને તમારા પ્લાન કેવા ચાલે છે, બધું એક જગ્યાએ. દરેક કાર્ડ તેનું કેલ્ક્યુલેટર ખોલે છે.'],
        report: ['શેર કરવા માટે એક પાનું', '<b>Summary PDF</b> તમારી લોન અને તેને પૂરી કરવાનો પ્લાન એક પાના પર મૂકે છે. તેને ડાઉનલોડ કરો અથવા પરિવાર, બેંક કે સલાહકારને મોકલો.'],
        ask: ['બસ પૂછો', 'તમારા શબ્દોમાં, ગુજરાતી, हिन्दी કે English માં પ્રશ્ન લખો: <b>દર મહિને 5,000 વધારે ભરું તો?</b> AI તમારો પ્રશ્ન સમજે છે, અને હિસાબ આ ઍપ તમારા ડિવાઇસ પર જ કરે છે. તમારી લોન મોકલાતી નથી.'],
        loans: ['તમારી લોન ઉમેરો', 'રકમ, વાર્ષિક વ્યાજદર, મહિના અને શરૂઆતની તારીખ લખો. <b>Interest only</b> અથવા <b>Principal + interest</b> (EMI) પસંદ કરો. વધુ લોન માટે <b>+ Add another loan</b>.'],
        letter: ['બેંકનો પત્ર છે?', 'તેની PDF, સ્કેન કે ફોટો પસંદ કરો અને લોનની વિગતો ભરાઈ જશે. ઉમેરતા પહેલાં તપાસી લો. પત્ર તમારા ડિવાઇસ પર જ વંચાય છે, ક્યાંય અપલોડ થતો નથી.'],
        prepay: ['પ્રીપેમેન્ટ અને વ્યાજદરમાં ફેરફાર', 'વધારાની રકમ ભરો છો, અથવા બેંકે વ્યાજદર બદલ્યો? તારીખ સાથે અહીં ઉમેરો.'],
        stepup: ['વધતો EMI અને ચુકવણીમાં વિરામ', 'EMI દર વર્ષે થોડો વધે એમ રાખો, અથવા શરૂઆતમાં થોડા મહિનાનો વિરામ લો, જેમ ઘણી એજ્યુકેશન લોનમાં હોય છે.'],
        next: ['તમારી આગલી ચુકવણી', 'આવતી 1 તારીખે બધી લોનના કુલ કેટલા ભરવાના છે. વ્યાજ દરરોજ લાગે છે અને પાછલા મહિનાનું 1 તારીખે ચૂકવાય છે.'],
        views: ['તમારી લોન વિશે વધુ', 'આ બટનથી <b>My loans</b> ના બીજા ભાગ ખૂલે છે: શેડ્યૂલ, ટેક્સ, વ્યાજદરમાં ફેરફાર, બેંક બદલવી અને રિમાઇન્ડર.'],
        compare: ['Interest only કે EMI?', 'દરેક લોન માટે બંને રીત બાજુબાજુમાં, જેથી કુલ ખર્ચ કેટલો થાય તે દેખાય.'],
        remind: ['ચુકવણીની યાદ', '<b>Remind me</b> ચાલુ કરો એટલે દરેક ચુકવણી તમારા ફોન કે કમ્પ્યુટરના કૅલેન્ડરમાં ઉમેરી શકાય. તારીખ, સમય અને કેટલા રિમાઇન્ડર, તે તમે પસંદ કરો છો.'],
        loantax: ['તમારી લોન પર ટેક્સ', 'ભારત અથવા US માટે, દરેક લોનથી વર્ષવાર કેટલો ટેક્સ બચી શકે. તે <b>Strategy</b> માં લખેલી ટેક્સની વિગતો વાપરે છે.'],
        shock: ['વ્યાજદર બદલાય તો?', 'સ્લાઇડર ખસેડો અને જુઓ કે દર વધે કે ઘટે તો EMI અથવા લોનનો સમય કેટલો બદલાય.'],
        refi: ['બેંક બદલવી?', 'ઓછા વ્યાજદરવાળી બેંકમાં લોન ખસેડવાની સરખામણી અહીં રહેવા સાથે કરો. તે ફી ગણે છે અને ફી ક્યારે વસૂલ થાય તે બતાવે છે.'],
        schedule: ['આખું શેડ્યૂલ', 'દરેક ચુકવણી: મહિના, વર્ષ કે દિવસ પ્રમાણે. ઉપરના ચાર્ટ આ જ આંકડા બતાવે છે.'],
        assets: ['Strategy: તમારી પાસે શું છે', 'બચત, ડિપોઝિટ, રોકાણ અને આવનારું બોનસ લખો. લોન વહેલી પૂરી કરવા તેનો ઉપયોગ કેવી રીતે કરવો તે Strategy બતાવે છે.'],
        tax: ['ટેક્સની વિગતો ઉમેરો', 'દરેક લોન અને રોકાણની ટેક્સ પછી સરખામણી માટે India અથવા United States પસંદ કરો, અથવા ટેક્સ ન ગણવા <b>Skip</b>.'],
        plan: ['શું કરવું, એક પછી એક', 'તારીખ પ્રમાણે તમારો પ્લાન, અને દરેક પગલાથી કેટલું બચે. એક બટનથી પ્રીપેમેન્ટ <b>My loans</b> માં ઉમેરાય છે.'],
        ways: ['ત્રણ રીતની સરખામણી', 'હમણાં જેમ છે તેમ, પ્લાન પ્રમાણે, અથવા પૈસાનું રોકાણ: દરેકમાં વ્યાજ અને તમારી કુલ સંપત્તિ જુઓ.'],
        emi: ['EMI calculator', 'એક લોન માટે ઝડપી કેલ્ક્યુલેટર. <b>Calculate</b> માં પસંદ કરો કે શું શોધવું છે: હપ્તો, રકમ, વ્યાજદર કે સમય.'],
        savings: ['Savings (બચત)', 'ચક્રવૃદ્ધિ વ્યાજ, નિયમિત જમા કે ઉપાડ અને એક વારની રકમથી પૈસા કેવી રીતે વધે છે તે જુઓ.'],
        today: ['આજના પૈસામાં', 'ભાવ વધે છે, એટલે એટલા જ પૈસામાં પછી ઓછું ખરીદાય છે. <b>Show in today’s money</b> ચાલુ કરો અને જુઓ કે ભવિષ્યની રકમની આજે કેટલી કિંમત છે. તે દરેક કેલ્ક્યુલેટરમાં ચાલે છે અને તમારે ભરવાની રકમ બદલતું નથી.'],
        sip: ['SIP returns (SIP નું વળતર)', 'દર મહિને મ્યુચ્યુઅલ ફંડમાં રોકાણ કરો છો? રકમ અને ત્રણ વાર્ષિક વળતર લખો: <b>Pessimistic</b> (ઓછું), <b>Expected</b> (અપેક્ષિત) અને <b>Optimistic</b> (વધુ). પૈસા ક્યાંથી ક્યાં સુધી વધી શકે તે દેખાશે.'],
        goal: ['Goal planner (લક્ષ્ય આયોજન)', 'Savings થી ઊલટું: કેટલી રકમ જોઈએ, ક્યાં સુધીમાં અને અત્યારે કેટલી બચત છે તે લખો, એટલે મોંઘવારી ગણીને દર મહિને કેટલું બચાવવું તે દેખાશે.'],
        retire: ['Retirement (નિવૃત્તિ)', 'બચતમાંથી ઘર ચલાવવાનું આયોજન. એક સવાલ પસંદ કરો: પૈસા કેટલો સમય ચાલશે, દર મહિને કેટલા ઉપાડી શકાય, અથવા કામ છોડવા કેટલી રકમ જોઈએ. જવાબ ત્રણ વળતર પ્રમાણે દેખાશે.'],
        simple: ['Simple interest (સાદું વ્યાજ)', 'ઝડપી હિસાબ માટે: મુદ્દલ × દર × સમય. ચક્રવૃદ્ધિ વ્યાજ હોય તો કેટલું મળે તે પણ બતાવે છે.'],
        save: ['સેવ, શેર કે પ્રિન્ટ કરો', 'ગણતરીને નામ આપી સેવ કરો, શેર કરવા લિંક કૉપિ કરો, CSV બનાવો અથવા પ્રિન્ટ કરો. <b>Reset</b> થી ઉદાહરણના આંકડા પાછા આવે છે.'],
        saved: ['તમારી સેવ કરેલી ગણતરીઓ', 'અહીંથી ખોલો, બદલો કે કાઢી નાખો. એકાઉન્ટની સુવિધા ચાલુ હોય તો દરેક ડિવાઇસ પર રાખવા Sign in કરો; ગેસ્ટનું સેવ કરેલું ટેબ બંધ થતાં જતું રહે છે, અથવા ઍપમાં અને Home Screen પરથી ખોલો ત્યારે ફક્ત આ ફોન પર રહે છે.'],
        settings: ['મેનૂમાં બીજું પણ છે', '<b>Saved</b> કે <b>Guide</b> ખોલો, આ ટૂર ફરી લો, અથવા ચલણ (<b>Currency</b>) અને લાઇટ/ડાર્ક થીમ બદલો.'],
        apps: ['ફોનમાં પણ', '<b>Get the app</b> માં Android અને iPhone બંનેની રીત છે. તે પોતાના આઇકનથી ખૂલે છે અને ઇન્ટરનેટ વગર પણ ચાલે છે.'],
        guide: ['બસ, આટલું જ', '<b>Guide</b> દરેક સુવિધા English, ગુજરાતી અને हिन्दी માં સમજાવે છે. <b>Take the tour</b> બટન પણ અહીં છે. હવે તમારા પોતાના આંકડા લખો.'],
      },
    },
    hi: {
      welcome: 'स्वागत है! क्या हम सब कुछ दिखाएँ?',
      intro: 'हर सुविधा का छोटा परिचय, एक-एक करके। दिखने वाले आँकड़े सिर्फ़ उदाहरण हैं। अभी छोड़ दें तो भी बाद में <b>☰</b> मेन्यू या <b>Guide</b> से देख सकते हैं।',
      start: 'दिखाइए', skip: 'छोड़ें', skipTour: 'टूर छोड़ें', next: 'आगे', back: 'पीछे', done: 'पूरा हुआ',
      signin: 'पहले से अकाउंट है? Sign in करें', of: (n, t) => `चरण ${n} / ${t}`,
      steps: {
        menu: ['सब कुछ इस मेन्यू में है', 'ऊपर बाईं ओर <b>☰</b> बटन इसे खोलता और बंद करता है। <b>Dashboard</b> सबका सार दिखाता है, और बाकी हर एक अलग कैलकुलेटर है। <b>My loans</b> और <b>Strategy</b> साथ काम करते हैं; बाकी अलग हैं। लिखते ही नतीजे बदलते हैं।'],
        dash: ['आपका डैशबोर्ड', 'अगला भुगतान कितना है, कितना बाकी है और आपकी योजनाएँ कैसी चल रही हैं, सब एक जगह। हर कार्ड अपना कैलकुलेटर खोलता है।'],
        report: ['शेयर करने के लिए एक पन्ना', '<b>Summary PDF</b> आपके लोन और उन्हें चुकाने की योजना एक पन्ने पर रखता है। इसे डाउनलोड करें या परिवार, बैंक या सलाहकार को भेजें।'],
        ask: ['बस पूछिए', 'अपने शब्दों में, हिन्दी, ગુજરાતી या English में सवाल लिखें: <b>हर महीने 5,000 ज़्यादा दूँ तो?</b> AI आपका सवाल समझता है, और हिसाब यह ऐप आपके डिवाइस पर ही करता है। आपके लोन नहीं भेजे जाते।'],
        loans: ['अपने लोन जोड़ें', 'रकम, सालाना ब्याज दर, महीने और शुरू होने की तारीख लिखें। <b>Interest only</b> या <b>Principal + interest</b> (EMI) चुनें। और लोन के लिए <b>+ Add another loan</b>।'],
        letter: ['बैंक का पत्र है?', 'उसका PDF, स्कैन या फ़ोटो चुनें और लोन की जानकारी भर जाएगी। जोड़ने से पहले जाँच लें। पत्र आपके डिवाइस पर ही पढ़ा जाता है, कहीं अपलोड नहीं होता।'],
        prepay: ['प्रीपेमेंट और दर में बदलाव', 'कुछ अतिरिक्त चुका रहे हैं, या बैंक ने दर बदली है? तारीख के साथ यहाँ जोड़ें।'],
        stepup: ['बढ़ती EMI और भुगतान में विराम', 'EMI को हर साल थोड़ा बढ़ने दें, या शुरू में कुछ महीनों का विराम लें, जैसा कई एजुकेशन लोन में होता है।'],
        next: ['आपका अगला भुगतान', 'अगली 1 तारीख को सभी लोन का कुल भुगतान। ब्याज रोज़ लगता है और पिछले महीने का ब्याज 1 तारीख को चुकाया जाता है।'],
        views: ['आपके लोन के बारे में और', 'इन बटनों से <b>My loans</b> के बाकी हिस्से खुलते हैं: शेड्यूल, टैक्स, दर में बदलाव, बैंक बदलना और रिमाइंडर।'],
        compare: ['Interest only या EMI?', 'हर लोन के लिए दोनों तरीके साथ-साथ, ताकि दिखे कि कुल कितना खर्च होगा।'],
        remind: ['भुगतान की याद', '<b>Remind me</b> चालू करें तो हर भुगतान को अपने फ़ोन या कंप्यूटर के कैलेंडर में जोड़ सकते हैं। तारीख, समय और कितने रिमाइंडर, यह आप चुनते हैं।'],
        loantax: ['आपके लोन पर टैक्स', 'भारत या US के लिए, हर लोन से साल-दर-साल कितना टैक्स बच सकता है। यह <b>Strategy</b> में भरी टैक्स की जानकारी लेता है।'],
        shock: ['अगर दरें बदलें तो?', 'स्लाइडर खिसकाकर देखें कि दर बढ़ने या घटने से EMI या लोन की अवधि कितनी बदलती है।'],
        refi: ['बैंक बदलें?', 'कम दर वाले बैंक में लोन ले जाने की तुलना यहीं रहने से करें। यह फ़ीस गिनता है और बताता है कि वह कब वसूल होगी।'],
        schedule: ['पूरा शेड्यूल', 'हर भुगतान: महीने, साल या दिन के हिसाब से। ऊपर के चार्ट यही आँकड़े दिखाते हैं।'],
        assets: ['Strategy: आपके पास क्या है', 'बचत, डिपॉज़िट, निवेश और आने वाला बोनस लिखें। Strategy बताता है कि लोन जल्दी चुकाने में इनका उपयोग कैसे करें।'],
        tax: ['टैक्स की जानकारी जोड़ें', 'हर लोन और निवेश की टैक्स के बाद तुलना के लिए India या United States चुनें, या टैक्स न गिनने के लिए <b>Skip</b>।'],
        plan: ['क्या करें, एक-एक कदम', 'तारीख के क्रम में आपका प्लान, और हर कदम से कितनी बचत। एक बटन से प्रीपेमेंट <b>My loans</b> में जुड़ जाते हैं।'],
        ways: ['तीन तरीकों की तुलना', 'जैसा अभी है, प्लान के अनुसार, या पैसे का निवेश: हर तरीके में ब्याज और आपकी कुल संपत्ति देखें।'],
        emi: ['EMI calculator', 'एक लोन के लिए झटपट कैलकुलेटर। <b>Calculate</b> में चुनें कि क्या निकालना है: किस्त, रकम, दर या अवधि।'],
        savings: ['Savings (बचत)', 'देखें कि चक्रवृद्धि ब्याज, नियमित जमा या निकासी और एकमुश्त रकम से पैसा कैसे बढ़ता है।'],
        today: ['आज के पैसों में', 'दाम बढ़ते हैं, इसलिए उतने ही पैसों में बाद में कम चीज़ें आती हैं। <b>Show in today’s money</b> चालू करें और देखें कि भविष्य की रकम आज कितने के बराबर है। यह हर कैलकुलेटर में काम करता है और आपके भुगतान की रकम नहीं बदलता।'],
        sip: ['SIP returns (SIP का रिटर्न)', 'हर महीने म्यूचुअल फंड में निवेश करते हैं? रकम और तीन सालाना रिटर्न लिखें: <b>Pessimistic</b> (कम), <b>Expected</b> (अपेक्षित) और <b>Optimistic</b> (ज़्यादा)। पैसा कहाँ से कहाँ तक बढ़ सकता है, यह दिखेगा।'],
        goal: ['Goal planner (लक्ष्य योजना)', 'Savings का उल्टा: कितनी रकम चाहिए, कब तक और अभी कितनी बचत है, यह लिखें; महँगाई गिनकर हर महीने कितना बचाना है, यह दिखेगा।'],
        retire: ['Retirement (रिटायरमेंट)', 'बचत से घर चलाने की योजना। एक सवाल चुनें: पैसा कितने समय चलेगा, हर महीने कितना निकाल सकते हैं, या काम छोड़ने के लिए कितनी रकम चाहिए। जवाब तीन रिटर्न पर दिखेगा।'],
        simple: ['Simple interest (साधारण ब्याज)', 'झटपट हिसाब के लिए: मूलधन × दर × समय। चक्रवृद्धि ब्याज में कितना मिलता, यह भी दिखाता है।'],
        save: ['सेव, शेयर या प्रिंट करें', 'हिसाब को नाम देकर सेव करें, शेयर करने के लिए लिंक कॉपी करें, CSV बनाएँ या प्रिंट करें। <b>Reset</b> से उदाहरण के आँकड़े वापस आ जाते हैं।'],
        saved: ['आपके सेव किए हिसाब', 'यहाँ से खोलें, बदलें या हटाएँ। अकाउंट की सुविधा चालू हो तो हर डिवाइस पर रखने के लिए Sign in करें; गेस्ट का सेव किया हिसाब टैब बंद होने पर चला जाता है, या ऐप में और Home Screen से खोलने पर सिर्फ़ इसी फ़ोन पर रहता है।'],
        settings: ['मेन्यू में और भी है', '<b>Saved</b> या <b>Guide</b> खोलें, यह टूर फिर से लें, या मुद्रा (<b>Currency</b>) और लाइट/डार्क थीम बदलें।'],
        apps: ['फ़ोन पर भी', '<b>Get the app</b> में Android और iPhone दोनों का तरीका है। यह अपने आइकन से खुलता है और इंटरनेट के बिना भी चलता है।'],
        guide: ['बस इतना ही', '<b>Guide</b> हर सुविधा को English, ગુજરાતી और हिन्दी में समझाता है। <b>Take the tour</b> बटन भी यहीं है। अब अपने आँकड़े भरें।'],
      },
    },
  };

  /* ------------------------------ Showing it ------------------------------ */
  let current = null; // the open tour, if any

  /**
   * opts: { lang, welcome, showTab(name, view), showMenu(on), onLang(lang), onSignIn?, onEnd('done' | 'skipped' | 'later') }
   * welcome: begin with the "Shall we show you around?" card.
   */
  function start(opts) {
    if (current) return;
    const dlg = document.createElement('dialog');
    dlg.className = 'tour';
    dlg.setAttribute('aria-labelledby', 'tourTitle');
    dlg.innerHTML = '<div class="tour-spot"></div><div class="tour-card"></div>';
    document.body.appendChild(dlg);
    const spot = dlg.firstChild, card = dlg.lastChild;

    const steps = STEPS.filter((s) => (!s.site || !root.Native) && (!s.ask || root.APP_CONFIG?.askUrl));
    let lang = TEXT[opts.lang] ? opts.lang : 'en';
    let i = opts.welcome ? -1 : 0;
    let target = null;
    let opened = null;    // the <details> this step unfolded
    let settleUntil = 0;  // until then, keep the target in view while charts and tables load

    const visible = (el) => !!el && el.getClientRects().length > 0;
    const fold = () => { if (opened) { opened.open = false; opened = null; } };

    /** Get step n on screen; false when its part of the page isn't there (e.g. no valid loan yet). */
    function enter(n) {
      fold();
      const s = steps[n];
      opts.showTab(s.tab, s.view);
      opts.showMenu(!!s.menu);
      target = [...document.querySelectorAll(s.target)].find(visible) || null;
      if (!target) return false;
      if (s.open && !target.open) { target.open = true; opened = target; }
      return true;
    }
    function go(n, dir) {
      while (n >= 0 && n < steps.length && !enter(n)) n += dir;
      if (n >= steps.length) return end('done');
      if (n < 0) { if (dir < 0) go(0, 1); return undefined; }
      i = n;
      render();
      settleUntil = performance.now() + 900;
      reveal();
      return undefined;
    }

    function render() {
      const T = TEXT[lang];
      card.lang = lang;
      if (i < 0) {
        card.innerHTML = `
          <h2 id="tourTitle">${T.welcome}</h2>
          <p>${T.intro}</p>
          <div class="segmented small tour-langs" role="radiogroup" aria-label="Language / ભાષા / भाषा">
            ${[['en', 'English'], ['gu', 'ગુજરાતી'], ['hi', 'हिन्दी']].map(([k, l]) => `<label><input type="radio" name="tour-lang" value="${k}"${k === lang ? ' checked' : ''} /><span lang="${k}">${l}</span></label>`).join('')}
          </div>
          <div class="tour-actions">
            <button type="button" class="btn ghost" data-tour="skip">${T.skip}</button>
            <button type="button" class="btn" data-tour="next">${T.start}</button>
          </div>
          ${opts.onSignIn ? `<button type="button" class="link" data-tour="signin">${T.signin}</button>` : ''}`;
      } else {
        const [title, body] = T.steps[steps[i].id];
        const last = i === steps.length - 1;
        card.innerHTML = `
          <div class="tour-bar" aria-hidden="true"><span style="width:${((i + 1) / steps.length) * 100}%"></span></div>
          <div aria-live="polite">
            <p class="tour-count">${T.of(i + 1, steps.length)}</p>
            <h2 id="tourTitle">${title}</h2>
            <p>${body}</p>
          </div>
          <div class="tour-actions">
            ${last ? '' : `<button type="button" class="link" data-tour="skip">${T.skipTour}</button>`}
            <span class="tour-gap"></span>
            ${i > 0 ? `<button type="button" class="btn ghost" data-tour="back">${T.back}</button>` : ''}
            <button type="button" class="btn" data-tour="next">${last ? T.done : T.next}</button>
          </div>`;
      }
      card.querySelector('.btn[data-tour="next"]').focus({ preventScroll: true });
      place();
    }

    /** Scroll the target clear of the bar at the top; a tall one shows from its top. */
    function reveal() {
      if (!target) return;
      const room = innerHeight - (innerWidth <= 860 ? card.offsetHeight : 0) - 90;
      target.classList.add('tour-target');
      target.scrollIntoView({ block: innerWidth <= 860 || target.offsetHeight > room ? 'start' : 'center', inline: 'nearest', behavior: 'instant' });
      target.classList.remove('tour-target');
      place();
    }

    /** Put the highlight on the target and the card where it covers the least of it. */
    function place() {
      const W = document.documentElement.clientWidth, H = innerHeight, cw = card.offsetWidth, ch = card.offsetHeight;
      const m = 12, pad = 6;
      const at = (x, y) => { card.style.left = `${Math.round(x)}px`; card.style.top = `${Math.round(y)}px`; };
      spot.classList.toggle('none', !target);
      if (!target) { at((W - cw) / 2, Math.max(m, (H - ch) / 2)); return; }
      const b = target.getBoundingClientRect();
      const r = { l: Math.max(4, b.left - pad), t: Math.max(4, b.top - pad), r: Math.min(W - 4, b.right + pad), b: Math.min(H - 4, b.bottom + pad) };
      Object.assign(spot.style, { left: `${r.l}px`, top: `${r.t}px`, width: `${Math.max(0, r.r - r.l)}px`, height: `${Math.max(0, r.b - r.t)}px` });
      const cx = Math.min(Math.max(m, r.l), W - cw - m), cy = Math.min(Math.max(m, r.t), H - ch - m);
      const spots = [
        [cx, r.b + m], [cx, r.t - ch - m], [r.r + m, cy], [r.l - cw - m, cy], // below, above, right, left
      ];
      const hidden = ([x, y]) => {
        if (x < m - 1 || y < m - 1 || x + cw > W - m + 1 || y + ch > H - m + 1) return Infinity;
        return Math.max(0, Math.min(x + cw, r.r) - Math.max(x, r.l)) * Math.max(0, Math.min(y + ch, r.b) - Math.max(y, r.t));
      };
      let best = null, least = Infinity;
      for (const s of spots) { const h = hidden(s); if (h < least) { least = h; best = s; } }
      // No clear side: the bottom corner, so the top of the target (its heading) stays readable.
      at(...(best && !least ? best : [Math.max(0, W - cw - m), Math.max(0, H - ch - m)]));
    }

    const onMove = () => place();
    const onSize = () => (performance.now() < settleUntil ? reveal() : place());
    const watch = new ResizeObserver(onSize);
    watch.observe(document.querySelector('main'));
    addEventListener('scroll', onMove, true);
    addEventListener('resize', reveal);

    function end(how) {
      fold();
      opts.showMenu(false);
      watch.disconnect();
      removeEventListener('scroll', onMove, true);
      removeEventListener('resize', reveal);
      dlg.close();
      dlg.remove();
      current = null;
      opts.onEnd(how);
    }

    const next = () => go(i + 1, 1);
    const back = () => { if (i > 0) go(i - 1, -1); };
    card.addEventListener('click', (e) => {
      const act = e.target.closest('[data-tour]')?.dataset.tour;
      if (act === 'next') next();
      if (act === 'back') back();
      if (act === 'skip') end('skipped');
      if (act === 'signin') { end('later'); opts.onSignIn(); }
    });
    card.addEventListener('change', (e) => {
      if (e.target.name !== 'tour-lang') return;
      lang = e.target.value;
      opts.onLang(lang);
      render();
      card.querySelector('input:checked').focus();
    });
    dlg.addEventListener('keydown', (e) => {
      if (i < 0) return; // arrows pick the language there
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') back();
    });
    // Esc skips, like the button.
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); end('skipped'); });

    current = { end };
    dlg.showModal();
    if (i < 0) render(); else go(0, 1);
  }

  const api = { STEPS, TEXT, start, get open() { return !!current; }, close(how) { current?.end(how); } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tour = api;
})(typeof window !== 'undefined' ? window : globalThis);
