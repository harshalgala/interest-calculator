/*
 * In-app guide in English, Gujarati and Hindi. Button and page names stay in English
 * in every language so people can match them to what they see on screen.
 */
(function (root) {
  'use strict';
  const GUIDE = {
    en: {
      title: 'How to use',
      lead: 'Pick a calculator from the ☰ menu at the top left and type your numbers. Results update as you type.',
      sections: [
        {
          ico: '📊', title: 'Dashboard',
          items: [
            'Your next payment, what you owe, when you’ll be debt-free, and how your plans are doing, all in one place.',
            'Each card opens the calculator behind it. Change the numbers there and the dashboard follows.',
            '<b>Example numbers</b> marks figures you haven’t replaced with your own yet.',
            '<b>Summary PDF</b> makes one page with your loans and your plan from <b>Strategy</b>, to download, print or send. You can put a name on it or leave the plan out. The button is also at the bottom of <b>My loans</b> and <b>Strategy</b>. It’s made on your device; nothing is uploaded.',
          ],
        },
        {
          ico: '💬', title: 'Ask AI', ask: true,
          items: [
            'Ask in your own words, in English, हिन्दी or ગુજરાતી, and the answer comes in the same language. You can ask about paying extra, a bonus, rates going up or down, moving a loan to another bank, finishing by a date, a new loan’s EMI, saving for a goal, a SIP or retirement.',
            'The AI only works out what you’re asking. The app does the maths, from the loans you entered. Above each answer it says what it understood; if that’s wrong, ask in other words.',
            'Only your question is sent, so leave out names and account numbers. It isn’t kept, and neither are the answers: they go when you close the page.',
            'The free questions are shared by everyone and can run out for the day. The questions to try, under the box, always work, even without a connection.',
          ],
        },
        {
          ico: '🏠', title: 'My loans',
          items: [
            'The buttons above the results open each part: <b>Overview</b>, <b>Schedule</b>, <b>Tax</b>, <b>Rate changes</b>, <b>Switch lender</b> and <b>Reminders</b>.',
            'Add each loan: amount, rate, months and start date.',
            'Or press <b>Fill in from a loan letter</b> and choose your bank’s PDF, a scan or a photo. The amount, rate, months and date are filled in; check them before you add the loan. It’s read on your device, nothing is uploaded.',
            'Interest is charged <b>every day</b>, counting the start date, and paid on the <b>1st of each month</b> for the month before. A 31-day month costs more than a 28-day one.',
            'Choose how you pay: <b>Interest only</b> (principal at the end) or <b>Principal + interest</b> (EMI). The <b>Interest only or EMI?</b> card compares both.',
            'Under <b>Prepayments &amp; rate changes</b>: pay an extra amount on any date to cut the principal, or set a new rate from a date.',
            'Under <b>Step-up EMI &amp; payment break</b>: let the EMI rise each year (start lower, or finish sooner), or start with a break of a few months, paying nothing or only the interest, as on many education loans.',
            '<b>Payment reminders</b>: turn on <b>Remind me</b>, choose the date and time, and add the payments to your calendar. It makes a calendar file that you open on your phone or computer. If your loans change, delete the old reminders and add them again.',
            '<b>Tax on your loans</b> shows the tax each loan saves, year by year: home-loan interest and principal, education-loan interest, or US mortgage interest. It uses the tax details and loan kinds from <b>Strategy</b>.',
            '<b>What if rates change?</b> moves every floating rate up or down from a date you pick. It shows the new EMI, or how much longer you pay if the EMI stays the same. Untick <b>Floating rate</b> for fixed-rate loans.',
            '<b>Switch lender?</b> compares moving a loan to a lower rate with staying, after the processing fee, any foreclosure charge and other costs. It shows the saving, when the costs are paid back, and the highest rate worth switching for.',
            'With several loans, each 1st shows the total for all of them. The <b>Daily</b> view lists every day’s interest.',
          ],
          example: '₹10,00,000 at 10% from 21 Nov → <b>1 Dec</b>: 10 days of interest (₹2,740). <b>1 Jan</b>: all 31 days of December. If the rate becomes 15% on 21 Dec, the 1 Jan payment is 20 days at 10% + 11 days at 15%.',
        },
        {
          ico: '🎯', title: 'Strategy',
          items: [
            'Your loans come from <b>My loans</b>. Pick each one’s kind (home, education, car…) so tax is worked out right.',
            'Add what you have and what’s coming: savings, FDs/CDs, RDs, funds and stocks, PPF/bonds, money you lent, a bonus. Untick <b>OK to use for the loans</b> for anything you want left alone.',
            'Enter your spare money a month and how many months of EMIs to keep as an emergency fund.',
            'Under <b>Tax</b>, pick India or the US and the year. Each loan and investment is compared <b>after tax</b>.',
            '<b>What to do</b> lists each step with what it saves. <b>Three ways compared</b> shows as now, the plan, and investing instead.',
            '<b>Costliest first or smallest first?</b> runs the plan both ways. Costliest first pays the least interest; smallest first closes a loan sooner. One button switches.',
            '<b>Add these prepayments to My loans</b> puts the plan into My loans (marked “plan”) so you see it day by day.',
          ],
          example: 'An FD earning 5% (about 3.5% after 30% tax) is worth less than a home loan costing 10%. Using the FD when it matures to prepay the loan saves the difference.',
        },
        {
          ico: '🧾', title: 'EMI calculator',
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
          ico: '📈', title: 'SIP returns',
          items: [
            'What a monthly investment (SIP) in a mutual fund could grow to. You can also add an amount invested once, today.',
            'Markets don’t pay a fixed rate, so enter three yearly returns: <b>Pessimistic</b>, <b>Expected</b> and <b>Optimistic</b>. The shaded part of the chart is the range between them.',
            'The returns are your own guesses, after the fund’s costs and before tax. Real returns go up and down and can fall outside the range.',
          ],
          example: '5,000 a month for 10 years is 6,00,000 invested. At 5%, 10% and 15% a year it becomes about 7,75,000, 10,07,300 or 13,15,100.',
        },
        {
          ico: '🏁', title: 'Goal planner',
          items: [
            'Savings the other way round. Enter the amount you want in today’s money, the date, and what you have saved for it. It shows how much to save each month.',
            '<b>Inflation</b> raises the goal, because prices will be higher by then. Enter 0 to leave it out.',
            'To start with less, let the monthly saving rise by a set % each year.',
          ],
          example: 'You want 10,00,000 in 10 years and prices rise 5% a year. You will need about 16,28,900 by then. From nothing, at a 10% return, that is about 7,950 a month.',
        },
        {
          ico: '🏖️', title: 'Retirement',
          items: [
            'Living off your savings, also called a systematic withdrawal plan (SWP). Choose a question: <b>How long will it last?</b>, <b>How much can I take out?</b> or <b>How much do I need?</b> (to stop working, or FIRE).',
            'Withdrawals go up each year with prices, so they keep buying the same. Enter your spending in today’s money.',
            'You see the answer at three yearly returns. Under <b>First year of taking money out</b>, choose <b>Markets fall 20%</b> to see what a bad start does.',
            'Tax and fund exit charges are not taken off, and nothing is guaranteed.',
          ],
          example: 'You have 1,00,00,000 and take out 50,000 a month, rising 5% a year. At a 5% return it lasts 17 years, and at 10% about 33 and a half years.',
        },
        {
          ico: '➗', title: 'Simple interest',
          items: ['Interest = Principal × Rate × Time, shown per year, month and day.'],
        },
        {
          ico: '💾', title: 'Saving your work',
          items: [
            '<b>Sign in</b> (top right) with your email and a password. New accounts confirm their email first. Tap the 👁 to see the password you typed.',
            '<b>Save</b> asks for a name. Signed in, it goes to your account. As a guest it is <b>temporary</b>: on the website it disappears when you close the tab, and in the Android and iPhone apps, or opened from the Home Screen, it stays on that phone only. Create a free account to keep it.',
            '<b>No connection?</b> Signed in, you can still open, save, rename and delete. Changes are kept on your device as <b>Waiting to sync</b>, and go to your account by themselves when you’re back online and the app is open. If a calculation was changed on two devices, both are kept: yours gets “(copy)” in its name.',
            'Open it from <b>Saved</b> in the ☰ menu, change anything, then <b>Save changes</b>, or <b>Save as new</b> to keep both.',
            '<b>Copy link</b> shares all the inputs. <b>Export CSV</b> and <b>Print / PDF</b> give you the schedule.',
          ],
        },
        {
          ico: '💡', title: 'Tips',
          items: [
            '<b>Show in today’s money</b> (above the results) takes out rising prices, so you can see what a future amount would buy now. Set the inflation rate you expect; it stays on for every calculator until you turn it off.',
            'Your next payment, EMI, loan schedules and reminders always show the amount you’ll really pay.',
            'Change the currency and light/dark theme at the bottom of the ☰ menu. ₹ amounts use lakh and crore commas.',
            '<b>Get the app</b> in the website’s ☰ menu has the steps for Android and iPhone. It works offline.',
          ],
        },
        {
          ico: '📐', title: 'How it’s worked out',
          formulas: ['Daily interest = balance × rate ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), where r = yearly rate ÷ 12'],
        },
      ],
      disclaimer: 'Estimates for guidance only, not financial advice or an exact quote. Your bank may round or count days differently, and tax figures are simplified; check with a tax adviser.',
    },

    gu: {
      title: 'કેવી રીતે વાપરવું',
      lead: 'ઉપર ડાબે ☰ મેનૂમાંથી એક કેલ્ક્યુલેટર પસંદ કરો અને તમારા આંકડા લખો. પરિણામ તરત જ બદલાય છે.',
      sections: [
        {
          ico: '📊', title: 'Dashboard (ડેશબોર્ડ)',
          items: [
            'હવેની ચુકવણી, કેટલું બાકી છે, લોન ક્યારે પૂરી થશે અને તમારા પ્લાન કેવા ચાલે છે, બધું એક જગ્યાએ.',
            'દરેક કાર્ડ તેનું કેલ્ક્યુલેટર ખોલે છે. ત્યાં આંકડા બદલો એટલે ડેશબોર્ડ પણ બદલાય છે.',
            '<b>Example numbers</b> એટલે એ આંકડા હજી ઉદાહરણના છે, તમારા નથી.',
            '<b>Summary PDF</b> તમારી લોન અને <b>Strategy</b> નો પ્લાન એક પાના પર મૂકે છે, જેને ડાઉનલોડ, પ્રિન્ટ કે શેર કરી શકાય. તમે તેના પર નામ લખી શકો અથવા પ્લાન વગર બનાવી શકો. આ બટન <b>My loans</b> અને <b>Strategy</b> માં નીચે પણ છે. તે તમારા ડિવાઇસ પર જ બને છે; કંઈ અપલોડ થતું નથી.',
          ],
        },
        {
          ico: '💬', title: 'Ask AI', ask: true,
          items: [
            'તમારા શબ્દોમાં, ગુજરાતી, हिन्दी કે English માં પૂછો. જવાબ એ જ ભાષામાં મળે છે. વધારે ચુકવણી, બોનસ, દર વધે કે ઘટે, લોન બીજી બેંકમાં લઈ જવી, કોઈ તારીખ સુધીમાં પૂરું કરવું, નવી લોનની EMI, લક્ષ્ય માટે બચત, SIP કે નિવૃત્તિ વિશે પૂછી શકો છો.',
            'AI ફક્ત સમજે છે કે તમે શું પૂછો છો. હિસાબ ઍપ કરે છે, તમે નાખેલી લોન પરથી. દરેક જવાબની ઉપર લખેલું હોય છે કે શું સમજાયું; તે ખોટું હોય તો બીજા શબ્દોમાં પૂછો.',
            'ફક્ત તમારો પ્રશ્ન મોકલાય છે, એટલે તેમાં નામ કે ખાતા નંબર ન લખો. તે સાચવવામાં આવતો નથી, અને જવાબો પણ નહીં: પેજ બંધ કરતાં જ જતા રહે છે.',
            'મફત પ્રશ્નો બધા વચ્ચે વહેંચાયેલા છે અને દિવસ માટે પૂરા થઈ શકે છે. બૉક્સ નીચેના પ્રશ્નો હંમેશાં ચાલે છે, ઇન્ટરનેટ વગર પણ.',
          ],
        },
        {
          ico: '🏠', title: 'My loans (મારી લોન)',
          items: [
            'પરિણામની ઉપરના બટન દરેક ભાગ ખોલે છે: <b>Overview</b>, <b>Schedule</b>, <b>Tax</b>, <b>Rate changes</b>, <b>Switch lender</b> અને <b>Reminders</b>.',
            'દરેક લોન ઉમેરો: રકમ, વ્યાજદર, મહિના અને શરૂઆતની તારીખ.',
            'અથવા <b>Fill in from a loan letter</b> દબાવો અને બેંકના પત્રની PDF, સ્કેન કે ફોટો પસંદ કરો. રકમ, વ્યાજદર, મહિના અને તારીખ આપોઆપ ભરાઈ જાય છે; લોન ઉમેરતા પહેલાં તપાસી લો. પત્ર તમારા ડિવાઇસ પર જ વંચાય છે, ક્યાંય અપલોડ થતો નથી.',
            'વ્યાજ <b>દરરોજ</b> લાગે છે, શરૂઆતના દિવસ સહિત, અને <b>દર મહિનાની 1 તારીખે</b> પાછલા મહિનાનું ચૂકવાય છે. 31 દિવસનો મહિનો 28 દિવસના મહિના કરતાં મોંઘો પડે છે.',
            'ચૂકવણીની રીત પસંદ કરો: <b>Interest only</b> (માત્ર વ્યાજ, મુદ્દલ છેલ્લે) અથવા <b>Principal + interest</b> (EMI). <b>Interest only or EMI?</b> કાર્ડ બંનેની સરખામણી કરે છે.',
            '<b>Prepayments &amp; rate changes</b> માં: કોઈપણ તારીખે વધારાની રકમ ભરી મુદ્દલ ઘટાડો, અથવા કોઈ તારીખથી નવો વ્યાજદર મૂકો.',
            '<b>Step-up EMI &amp; payment break</b> માં: EMI દર વર્ષે વધે એમ રાખો (ઓછા EMIથી શરૂ કરો, અથવા લોન વહેલી પૂરી કરો), અથવા શરૂઆતમાં થોડા મહિનાનો બ્રેક રાખો – કંઈ ન ભરો કે માત્ર વ્યાજ ભરો, જેમ ઘણી એજ્યુકેશન લોનમાં હોય છે.',
            '<b>Payment reminders</b>: <b>Remind me</b> ચાલુ કરો, તારીખ અને સમય પસંદ કરો, અને ચુકવણીઓ તમારા કૅલેન્ડરમાં ઉમેરો. તે એક કૅલેન્ડર ફાઇલ બનાવે છે, જે ફોન કે કમ્પ્યુટર પર ખોલવાની હોય છે. લોનમાં ફેરફાર થાય તો જૂના રિમાઇન્ડર કાઢીને ફરી ઉમેરો.',
            '<b>Tax on your loans</b> દરેક લોનથી વર્ષવાર કેટલો ટેક્સ બચે છે તે બતાવે છે: હોમ લોનનું વ્યાજ અને મુદ્દલ, એજ્યુકેશન લોનનું વ્યાજ, અથવા અમેરિકામાં મોર્ગેજ વ્યાજ. તે <b>Strategy</b> માં ભરેલી ટેક્સની વિગતો અને લોનના પ્રકાર વાપરે છે.',
            '<b>What if rates change?</b> તમે પસંદ કરેલી તારીખથી દરેક ફ્લોટિંગ વ્યાજદર વધારે કે ઘટાડે છે. તે નવો EMI બતાવે છે, અથવા EMI એ જ રહે તો લોન કેટલા મહિના વધુ ચાલે. ફિક્સ્ડ રેટવાળી લોન માટે <b>Floating rate</b> નું ટિક કાઢી નાખો.',
            '<b>Switch lender?</b> ઓછા વ્યાજદરવાળી બેંકમાં લોન ખસેડવાની સરખામણી અહીં રહેવા સાથે કરે છે: પ્રોસેસિંગ ફી, ફોરક્લોઝર ચાર્જ અને બીજા ખર્ચ ગણીને. કેટલી બચત થાય, ખર્ચ ક્યારે વસૂલ થાય અને કયા દર સુધી બદલવું ફાયદાકારક છે તે બતાવે છે.',
            'એકથી વધુ લોન હોય તો દર 1 તારીખે બધાનો કુલ સરવાળો દેખાય છે. <b>Daily</b> વ્યૂમાં દરેક દિવસનું વ્યાજ દેખાય છે.',
          ],
          example: '₹10,00,000, 10%, 21 નવેમ્બરથી → <b>1 ડિસેમ્બર</b>: 10 દિવસનું વ્યાજ (₹2,740). <b>1 જાન્યુઆરી</b>: ડિસેમ્બરના પૂરા 31 દિવસ. જો 21 ડિસેમ્બરથી દર 15% થાય, તો 1 જાન્યુઆરીની ચુકવણીમાં 20 દિવસ 10% અને 11 દિવસ 15% પર ગણાય.',
        },
        {
          ico: '🎯', title: 'Strategy (વ્યૂહરચના)',
          items: [
            'લોન <b>My loans</b> માંથી આવે છે. દરેક લોનનો પ્રકાર (ઘર, શિક્ષણ, કાર…) પસંદ કરો જેથી ટેક્સ સાચો ગણાય.',
            'તમારી પાસે શું છે અને શું આવવાનું છે તે ઉમેરો: બચત, FD, RD, મ્યુચ્યુઅલ ફંડ અને શેર, PPF/બોન્ડ, ઉધાર આપેલા પૈસા, બોનસ. જેને અડવું ન હોય તેમાં <b>OK to use for the loans</b> કાઢી નાખો.',
            'દર મહિને બચતા પૈસા અને ઇમરજન્સી ફંડ માટે કેટલા મહિનાના EMI રાખવા તે લખો.',
            '<b>Tax</b> માં India અથવા US અને વર્ષ પસંદ કરો. દરેક લોન અને રોકાણની સરખામણી <b>ટેક્સ પછી</b> થાય છે.',
            '<b>What to do</b> માં દરેક પગલું અને તેની બચત દેખાય છે. <b>Three ways compared</b> હમણાં જેવું, પ્લાન અને રોકાણ – ત્રણેય બતાવે છે.',
            '<b>Costliest first or smallest first?</b> પ્લાનને બંને રીતે ગણે છે. સૌથી મોંઘી લોન પહેલાં ભરવાથી સૌથી ઓછું વ્યાજ લાગે છે; સૌથી નાની લોન પહેલાં ભરવાથી એક લોન વહેલી બંધ થાય છે. એક બટનથી રીત બદલી શકાય છે.',
            '<b>Add these prepayments to My loans</b> પ્લાનને My loans માં (“plan” નિશાની સાથે) ઉમેરે છે, જેથી રોજનો હિસાબ દેખાય.',
          ],
          example: '5% વાળી FD (30% ટેક્સ પછી લગભગ 3.5%) 10% ની હોમ લોન કરતાં ઓછું કમાય છે. FD પાકે ત્યારે તેનાથી લોન પ્રીપે કરવાથી એ તફાવત બચે છે.',
        },
        {
          ico: '🧾', title: 'EMI calculator',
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
          ico: '📈', title: 'SIP returns (SIP નું વળતર)',
          items: [
            'મ્યુચ્યુઅલ ફંડમાં દર મહિનાનું રોકાણ (SIP) કેટલું વધી શકે તે બતાવે છે. આજે એક વાર રોકવાની રકમ પણ ઉમેરી શકાય.',
            'બજાર નક્કી વ્યાજ આપતું નથી, એટલે ત્રણ વાર્ષિક વળતર લખો: <b>Pessimistic</b> (ઓછું), <b>Expected</b> (અપેક્ષિત) અને <b>Optimistic</b> (વધુ). ચાર્ટનો રંગીન ભાગ તેમની વચ્ચેનો ગાળો છે.',
            'વળતર તમારો પોતાનો અંદાજ છે, ફંડના ખર્ચ પછીનું અને ટેક્સ પહેલાંનું. ખરું વળતર વધે-ઘટે છે અને આ ગાળાની બહાર પણ જઈ શકે.',
          ],
          example: 'દર મહિને 5,000, 10 વર્ષ સુધી: કુલ રોકાણ 6,00,000. વર્ષે 5%, 10% અને 15% વળતરે લગભગ 7,75,000, 10,07,300 અથવા 13,15,100 થાય.',
        },
        {
          ico: '🏁', title: 'Goal planner (લક્ષ્ય આયોજન)',
          items: [
            'Savings થી ઊલટી ગણતરી. આજના ભાવે કેટલી રકમ જોઈએ, કઈ તારીખ સુધીમાં અને તેના માટે અત્યાર સુધી કેટલું બચાવ્યું છે તે લખો. દર મહિને કેટલું બચાવવું તે દેખાશે.',
            '<b>Inflation</b> (મોંઘવારી) થી ત્યાં સુધીમાં ભાવ વધે છે, એટલે લક્ષ્યની રકમ પણ વધે છે. ન ગણવી હોય તો 0 લખો.',
            'ઓછી રકમથી શરૂ કરવા, માસિક બચત દર વર્ષે અમુક % વધે એમ રાખો.',
          ],
          example: '10 વર્ષમાં 10,00,000 જોઈએ અને ભાવ વર્ષે 5% વધે, તો ત્યારે લગભગ 16,28,900 જોઈશે. શૂન્યથી શરૂ કરીને 10% વળતર મળે તો દર મહિને લગભગ 7,950.',
        },
        {
          ico: '🏖️', title: 'Retirement (નિવૃત્તિ)',
          items: [
            'બચતમાંથી દર મહિને પૈસા ઉપાડીને જીવવાનું આયોજન, જેને SWP પણ કહે છે. એક સવાલ પસંદ કરો: <b>How long will it last?</b> (કેટલો સમય ચાલશે), <b>How much can I take out?</b> (કેટલા ઉપાડી શકાય) અથવા <b>How much do I need?</b> (કામ છોડવા કેટલી રકમ જોઈએ).',
            'ભાવ વધે તેમ ઉપાડ પણ દર વર્ષે વધે છે, એટલે એટલી જ વસ્તુ ખરીદી શકાય. તમારો ખર્ચ આજના ભાવે લખો.',
            'જવાબ ત્રણ વાર્ષિક વળતર પ્રમાણે દેખાય છે. <b>First year of taking money out</b> માં <b>Markets fall 20%</b> પસંદ કરો અને જુઓ કે શરૂઆત ખરાબ થાય તો શું થાય.',
            'ટેક્સ અને ફંડમાંથી નીકળવાનો ચાર્જ બાદ કર્યો નથી, અને કંઈ ગેરંટી નથી.',
          ],
          example: 'તમારી પાસે 1,00,00,000 છે અને દર મહિને 50,000 ઉપાડો છો, જે દર વર્ષે 5% વધે છે. 5% વળતરે 17 વર્ષ ચાલે, અને 10% વળતરે લગભગ સાડા તેત્રીસ વર્ષ.',
        },
        {
          ico: '➗', title: 'Simple interest (સાદું વ્યાજ)',
          items: ['વ્યાજ = મુદ્દલ × દર × સમય. વર્ષ, મહિના અને દિવસ દીઠ વ્યાજ બતાવે છે.'],
        },
        {
          ico: '💾', title: 'તમારું કામ સાચવો',
          items: [
            'ઉપર જમણે <b>Sign in</b>: ઇમેઇલ અને પાસવર્ડથી. નવું ખાતું ખોલ્યા પછી ઇમેઇલની લિંકથી પુષ્ટિ કરો. લખેલો પાસવર્ડ જોવા 👁 પર ટૅપ કરો.',
            '<b>Save</b> નામ પૂછે છે. Sign in હોય તો ખાતામાં સચવાય છે. ગેસ્ટ તરીકેનું સેવ <b>કામચલાઉ</b> છે: વેબસાઇટ પર ટેબ બંધ કરતાં જ ભૂંસાઈ જાય છે, અને Android અને iPhone ઍપમાં, અથવા Home Screen પરથી ખોલો ત્યારે, તે ફક્ત એ જ ફોન પર રહે છે. કાયમ રાખવા મફત ખાતું બનાવો.',
            '<b>ઇન્ટરનેટ નથી?</b> Sign in હોય તો પણ ગણતરી ખોલી, સાચવી, નામ બદલી અને કાઢી શકો છો. ફેરફાર તમારા ડિવાઇસ પર <b>Waiting to sync</b> તરીકે રહે છે, અને ઇન્ટરનેટ પાછું આવે અને ઍપ ખુલ્લી હોય ત્યારે આપમેળે ખાતામાં પહોંચે છે. એક જ ગણતરી બે ડિવાઇસ પર બદલાઈ હોય તો બંને રહે છે: તમારી ગણતરીના નામમાં “(copy)” ઉમેરાય છે.',
            '☰ મેનૂમાં <b>Saved</b> માંથી ખોલો, ફેરફાર કરો, પછી <b>Save changes</b>, અથવા બંને રાખવા <b>Save as new</b>.',
            '<b>Copy link</b> થી બધી વિગતો શેર થાય છે. <b>Export CSV</b> અને <b>Print / PDF</b> થી કોષ્ટક મળે છે.',
          ],
        },
        {
          ico: '💡', title: 'ટિપ્સ',
          items: [
            '<b>Show in today’s money</b> (પરિણામની ઉપર) ભાવવધારો બાદ કરે છે, એટલે ભવિષ્યની રકમથી આજે કેટલું ખરીદી શકાય તે દેખાય છે. તમને લાગે તે ફુગાવાનો દર લખો; બંધ કરો ત્યાં સુધી તે દરેક કેલ્ક્યુલેટરમાં ચાલુ રહે છે.',
            'આગલી ચુકવણી, EMI, લોનનું શેડ્યૂલ અને રિમાઇન્ડર હંમેશા તમારે ખરેખર ભરવાની રકમ બતાવે છે.',
            '☰ મેનૂમાં નીચેથી ચલણ (currency) અને લાઇટ/ડાર્ક થીમ બદલો. ₹ની રકમ લાખ/કરોડ પ્રમાણે અલ્પવિરામ સાથે દેખાય છે.',
            'ફોનમાં ઇન્સ્ટોલ કરવા વેબસાઇટના ☰ મેનૂમાં <b>Get the app</b> ખોલો: Android અને iPhone બંનેની રીત ત્યાં છે. ઇન્ટરનેટ વગર પણ ચાલે છે.',
          ],
        },
        {
          ico: '📐', title: 'ગણતરી કેવી રીતે થાય છે',
          formulas: ['દૈનિક વ્યાજ = બાકી રકમ × દર ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), જ્યાં r = વાર્ષિક દર ÷ 12'],
        },
      ],
      disclaimer: 'આ માત્ર અંદાજ છે, નાણાકીય સલાહ કે ચોક્કસ ક્વોટ નથી. તમારી બેંક રાઉન્ડિંગ કે દિવસોની ગણતરી અલગ રીતે કરી શકે છે, અને ટેક્સની ગણતરી સરળ બનાવેલી છે; ટેક્સ સલાહકારને પૂછો.',
    },

    hi: {
      title: 'कैसे इस्तेमाल करें',
      lead: 'ऊपर बाईं ओर ☰ मेन्यू से कोई कैलकुलेटर चुनें और अपने आँकड़े लिखें। नतीजे तुरंत बदलते हैं।',
      sections: [
        {
          ico: '📊', title: 'Dashboard (डैशबोर्ड)',
          items: [
            'अगला भुगतान, कितना बाकी है, लोन कब ख़त्म होगा और आपकी योजनाएँ कैसी चल रही हैं, सब एक जगह।',
            'हर कार्ड अपना कैलकुलेटर खोलता है। वहाँ आँकड़े बदलें तो डैशबोर्ड भी बदल जाता है।',
            '<b>Example numbers</b> का मतलब है कि वे आँकड़े अभी उदाहरण के हैं, आपके नहीं।',
            '<b>Summary PDF</b> आपके लोन और <b>Strategy</b> की योजना एक पन्ने पर रखता है, जिसे डाउनलोड, प्रिंट या शेयर किया जा सकता है। आप उस पर नाम लिख सकते हैं या योजना के बिना बना सकते हैं। यह बटन <b>My loans</b> और <b>Strategy</b> में नीचे भी है। यह आपके डिवाइस पर ही बनता है; कुछ भी अपलोड नहीं होता।',
          ],
        },
        {
          ico: '💬', title: 'Ask AI', ask: true,
          items: [
            'अपने शब्दों में, हिन्दी, ગુજરાતી या English में पूछें। जवाब उसी भाषा में मिलता है। ज़्यादा भुगतान, बोनस, दर बढ़ने या घटने, लोन दूसरे बैंक में ले जाने, किसी तारीख़ तक पूरा करने, नए लोन की EMI, लक्ष्य के लिए बचत, SIP या रिटायरमेंट के बारे में पूछ सकते हैं।',
            'AI सिर्फ़ यह समझता है कि आप क्या पूछ रहे हैं। हिसाब ऐप करता है, आपके डाले हुए लोन से। हर जवाब के ऊपर लिखा होता है कि क्या समझा गया; वह ग़लत हो तो दूसरे शब्दों में पूछें।',
            'सिर्फ़ आपका सवाल भेजा जाता है, इसलिए उसमें नाम या खाता नंबर न लिखें। वह रखा नहीं जाता, और जवाब भी नहीं: पेज बंद करते ही चले जाते हैं।',
            'मुफ़्त सवाल सबके बीच साझा हैं और दिन के लिए ख़त्म हो सकते हैं। बॉक्स के नीचे वाले सवाल हमेशा चलते हैं, इंटरनेट के बिना भी।',
          ],
        },
        {
          ico: '🏠', title: 'My loans (मेरे लोन)',
          items: [
            'नतीजों के ऊपर के बटन हर हिस्सा खोलते हैं: <b>Overview</b>, <b>Schedule</b>, <b>Tax</b>, <b>Rate changes</b>, <b>Switch lender</b> और <b>Reminders</b>।',
            'हर लोन जोड़ें: रकम, ब्याज दर, महीने और शुरू होने की तारीख़।',
            'या <b>Fill in from a loan letter</b> दबाएँ और बैंक के पत्र का PDF, स्कैन या फ़ोटो चुनें। रकम, ब्याज दर, महीने और तारीख़ अपने आप भर जाते हैं; लोन जोड़ने से पहले जाँच लें। पत्र आपके डिवाइस पर ही पढ़ा जाता है, कहीं अपलोड नहीं होता।',
            'ब्याज <b>रोज़</b> लगता है, शुरू वाले दिन समेत, और <b>हर महीने की 1 तारीख़</b> को पिछले महीने का चुकाया जाता है। 31 दिन का महीना 28 दिन वाले से महँगा पड़ता है।',
            'भुगतान का तरीका चुनें: <b>Interest only</b> (सिर्फ़ ब्याज, मूलधन आख़िर में) या <b>Principal + interest</b> (EMI)। <b>Interest only or EMI?</b> कार्ड दोनों की तुलना करता है।',
            '<b>Prepayments &amp; rate changes</b> में: किसी भी तारीख़ को अतिरिक्त रकम देकर मूलधन घटाएँ, या किसी तारीख़ से नई ब्याज दर डालें।',
            '<b>Step-up EMI &amp; payment break</b> में: EMI हर साल बढ़े ऐसा रखें (कम EMI से शुरू करें, या लोन जल्दी ख़त्म करें), या शुरुआत में कुछ महीनों का ब्रेक रखें – कुछ न भरें या सिर्फ़ ब्याज भरें, जैसा कई एजुकेशन लोन में होता है।',
            '<b>Payment reminders</b>: <b>Remind me</b> चालू करें, तारीख और समय चुनें, और भुगतान अपने कैलेंडर में जोड़ें। यह एक कैलेंडर फ़ाइल बनाता है, जिसे फ़ोन या कंप्यूटर पर खोलना होता है। लोन बदले तो पुराने रिमाइंडर हटाकर फिर से जोड़ें।',
            '<b>Tax on your loans</b> हर लोन से साल-दर-साल कितना टैक्स बचता है, यह दिखाता है: होम लोन का ब्याज और मूलधन, एजुकेशन लोन का ब्याज, या अमेरिका में मॉर्गेज ब्याज। यह <b>Strategy</b> में भरी टैक्स की जानकारी और लोन के प्रकार इस्तेमाल करता है।',
            '<b>What if rates change?</b> आपकी चुनी तारीख़ से हर फ़्लोटिंग ब्याज दर को ऊपर या नीचे करता है। यह नई EMI दिखाता है, या EMI वही रहे तो लोन कितने महीने ज़्यादा चलेगा। फ़िक्स्ड रेट वाले लोन के लिए <b>Floating rate</b> का टिक हटा दें।',
            '<b>Switch lender?</b> कम ब्याज दर वाले बैंक में लोन ले जाने की तुलना यहीं रहने से करता है: प्रोसेसिंग फ़ीस, फ़ोरक्लोज़र चार्ज और दूसरे ख़र्च जोड़कर। कितनी बचत होगी, ख़र्च कब वसूल होगा और किस दर तक बदलना फ़ायदेमंद है, यह दिखाता है।',
            'कई लोन हों तो हर 1 तारीख़ को सबका कुल जोड़ दिखता है। <b>Daily</b> व्यू में हर दिन का ब्याज दिखता है।',
          ],
          example: '₹10,00,000, 10%, 21 नवंबर से → <b>1 दिसंबर</b>: 10 दिन का ब्याज (₹2,740)। <b>1 जनवरी</b>: दिसंबर के पूरे 31 दिन। अगर 21 दिसंबर से दर 15% हो जाए, तो 1 जनवरी की किस्त में 20 दिन 10% और 11 दिन 15% पर गिने जाते हैं।',
        },
        {
          ico: '🎯', title: 'Strategy (रणनीति)',
          items: [
            'लोन <b>My loans</b> से आते हैं। हर लोन का प्रकार (घर, शिक्षा, कार…) चुनें ताकि टैक्स सही गिना जाए।',
            'जो आपके पास है और जो आने वाला है, जोड़ें: बचत, FD, RD, म्यूचुअल फंड और शेयर, PPF/बॉन्ड, उधार दिए पैसे, बोनस। जिसे छूना न हो उसमें <b>OK to use for the loans</b> हटा दें।',
            'हर महीने बचने वाले पैसे और इमरजेंसी फंड के लिए कितने महीनों की EMI रखनी है, लिखें।',
            '<b>Tax</b> में India या US और साल चुनें। हर लोन और निवेश की तुलना <b>टैक्स के बाद</b> होती है।',
            '<b>What to do</b> में हर कदम और उसकी बचत दिखती है। <b>Three ways compared</b> अभी जैसा, प्लान और निवेश – तीनों दिखाता है।',
            '<b>Costliest first or smallest first?</b> प्लान को दोनों तरह से गिनता है। सबसे महँगा लोन पहले चुकाने से सबसे कम ब्याज लगता है; सबसे छोटा लोन पहले चुकाने से एक लोन जल्दी बंद होता है। एक बटन से तरीका बदल सकते हैं।',
            '<b>Add these prepayments to My loans</b> प्लान को My loans में (“plan” निशान के साथ) जोड़ता है, ताकि रोज़ का हिसाब दिखे।',
          ],
          example: '5% वाली FD (30% टैक्स के बाद लगभग 3.5%) 10% के होम लोन से कम कमाती है। FD पकने पर उससे लोन प्रीपे करने से यह अंतर बचता है।',
        },
        {
          ico: '🧾', title: 'EMI calculator',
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
          ico: '📈', title: 'SIP returns (SIP का रिटर्न)',
          items: [
            'म्यूचुअल फंड में हर महीने का निवेश (SIP) कितना बढ़ सकता है, यह दिखाता है। आज एक बार लगाई जाने वाली रकम भी जोड़ सकते हैं।',
            'बाज़ार तय ब्याज नहीं देता, इसलिए तीन सालाना रिटर्न लिखें: <b>Pessimistic</b> (कम), <b>Expected</b> (अपेक्षित) और <b>Optimistic</b> (ज़्यादा)। चार्ट का रंगीन हिस्सा इनके बीच का दायरा है।',
            'रिटर्न आपका अपना अनुमान है, फंड के खर्च के बाद और टैक्स से पहले का। असली रिटर्न घटता-बढ़ता है और इस दायरे से बाहर भी जा सकता है।',
          ],
          example: 'हर महीने 5,000, 10 साल तक: कुल निवेश 6,00,000। सालाना 5%, 10% और 15% पर लगभग 7,75,000, 10,07,300 या 13,15,100 बनता है।',
        },
        {
          ico: '🏁', title: 'Goal planner (लक्ष्य योजना)',
          items: [
            'Savings का उल्टा हिसाब। आज के दाम पर कितनी रकम चाहिए, किस तारीख तक और उसके लिए अब तक कितना बचाया है, यह लिखें। हर महीने कितना बचाना है, यह दिखेगा।',
            '<b>Inflation</b> (महँगाई) से तब तक दाम बढ़ते हैं, इसलिए लक्ष्य की रकम भी बढ़ती है। न गिननी हो तो 0 लिखें।',
            'कम रकम से शुरू करने के लिए, मासिक बचत हर साल कुछ % बढ़ने दें।',
          ],
          example: '10 साल में 10,00,000 चाहिए और दाम साल में 5% बढ़ते हैं, तो तब लगभग 16,28,900 चाहिए होंगे। शून्य से शुरू करके 10% रिटर्न मिले तो हर महीने लगभग 7,950।',
        },
        {
          ico: '🏖️', title: 'Retirement (रिटायरमेंट)',
          items: [
            'बचत से हर महीने पैसे निकालकर जीने की योजना, जिसे SWP भी कहते हैं। एक सवाल चुनें: <b>How long will it last?</b> (कितने समय चलेगा), <b>How much can I take out?</b> (कितना निकाल सकते हैं) या <b>How much do I need?</b> (काम छोड़ने के लिए कितनी रकम चाहिए)।',
            'दाम बढ़ने के साथ निकासी भी हर साल बढ़ती है, ताकि उतनी ही चीज़ें आ सकें। अपना खर्च आज के दाम पर लिखें।',
            'जवाब तीन सालाना रिटर्न पर दिखता है। <b>First year of taking money out</b> में <b>Markets fall 20%</b> चुनें और देखें कि शुरुआत ख़राब हो तो क्या होता है।',
            'टैक्स और फंड से निकलने का शुल्क नहीं घटाया गया है, और कुछ भी गारंटी नहीं है।',
          ],
          example: 'आपके पास 1,00,00,000 हैं और हर महीने 50,000 निकालते हैं, जो हर साल 5% बढ़ता है। 5% रिटर्न पर 17 साल चलता है, और 10% पर लगभग साढ़े तैंतीस साल।',
        },
        {
          ico: '➗', title: 'Simple interest (साधारण ब्याज)',
          items: ['ब्याज = मूलधन × दर × समय। साल, महीने और दिन के हिसाब से ब्याज दिखाता है।'],
        },
        {
          ico: '💾', title: 'अपना काम सहेजें',
          items: [
            'ऊपर दाईं ओर <b>Sign in</b>: ईमेल और पासवर्ड से। नया खाता बनाने के बाद ईमेल के लिंक से पुष्टि करें। लिखा हुआ पासवर्ड देखने के लिए 👁 पर टैप करें।',
            '<b>Save</b> नाम पूछता है। Sign in हों तो खाते में सहेजा जाता है। गेस्ट के तौर पर सेव <b>अस्थायी</b> है: वेबसाइट पर टैब बंद करते ही मिट जाता है, और Android और iPhone ऐप में, या Home Screen से खोलने पर, सिर्फ़ उसी फ़ोन पर रहता है। हमेशा रखने के लिए मुफ़्त खाता बनाएँ।',
            '<b>इंटरनेट नहीं है?</b> Sign in हों तो भी गणना खोल, सहेज और हटा सकते हैं, और उसका नाम बदल सकते हैं। बदलाव आपके डिवाइस पर <b>Waiting to sync</b> के साथ रहते हैं, और इंटरनेट लौटने पर ऐप खुला हो तो अपने आप खाते में पहुँच जाते हैं। एक ही गणना दो डिवाइस पर बदली हो तो दोनों रहती हैं: आपकी गणना के नाम में “(copy)” जुड़ जाता है।',
            '☰ मेन्यू में <b>Saved</b> से खोलें, बदलाव करें, फिर <b>Save changes</b>, या दोनों रखने के लिए <b>Save as new</b>।',
            '<b>Copy link</b> से सारी जानकारी शेयर होती है। <b>Export CSV</b> और <b>Print / PDF</b> से तालिका मिलती है।',
          ],
        },
        {
          ico: '💡', title: 'सुझाव',
          items: [
            '<b>Show in today’s money</b> (नतीजों के ऊपर) महँगाई हटा देता है, ताकि दिखे कि भविष्य की रकम से आज कितना ख़रीदा जा सकता है। महँगाई की अनुमानित दर लिखें; बंद करने तक यह हर कैलकुलेटर में चालू रहता है।',
            'अगला भुगतान, EMI, लोन का शेड्यूल और रिमाइंडर हमेशा वही रकम दिखाते हैं जो आपको सच में चुकानी है।',
            '☰ मेन्यू में नीचे से मुद्रा (currency) और लाइट/डार्क थीम बदलें। ₹ की रकम लाख/करोड़ के हिसाब से कॉमा के साथ दिखती है।',
            'फ़ोन में इंस्टॉल करने के लिए वेबसाइट के ☰ मेन्यू में <b>Get the app</b> खोलें: Android और iPhone दोनों का तरीका वहाँ है। इंटरनेट के बिना भी चलता है।',
          ],
        },
        {
          ico: '📐', title: 'हिसाब कैसे होता है',
          formulas: ['रोज़ का ब्याज = बकाया रकम × दर ÷ 365', 'EMI = P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), जहाँ r = सालाना दर ÷ 12'],
        },
      ],
      disclaimer: 'ये सिर्फ़ अनुमान हैं, वित्तीय सलाह या सटीक कोटेशन नहीं। आपका बैंक राउंडिंग या दिनों की गिनती अलग तरह से कर सकता है, और टैक्स का हिसाब सरल रखा गया है; टैक्स सलाहकार से पूछें।',
    },
  };

  /** Guide HTML for one language (content above is static and trusted). ask: whether Ask AI is set up. */
  function renderGuide(lang, { ask = true } = {}) {
    const g = GUIDE[lang] || GUIDE.en;
    const secs = g.sections.filter((s) => ask || !s.ask).map((s) => `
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
