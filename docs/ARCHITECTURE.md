# Architecture and setup

Technical notes for the [Interest & Loan Calculator](../README.md): how it is built, how the maths works, how the AI is used, how to run it, and how to turn on accounts and questions. What it does, with screenshots, is in [FEATURES.md](FEATURES.md).

## Overview

Plain HTML, CSS and JavaScript, with no framework and no build step. The maths engine is pure and kept apart from the UI, and it has its own tests. The Android and iPhone apps show the same files: see [APPS.md](APPS.md). Paths below such as `js/app.js` are inside `web/public`.

```mermaid
flowchart LR
    U([User]) --> UI["app.js<br/>forms · charts · tables · saving"]
    UI --> ENG["calc.js<br/>maths engine (pure, tested)"]
    UI --> ST["strategy.js<br/>pay-off plan (pure, tested)"]
    UI --> TX["tax.js<br/>India + US tax (pure, tested)"]
    ST --> ENG
    UI --> RM["reminders.js<br/>calendar file (pure, tested)"]
    UI --> LR["letter-read.js<br/>PDF.js · Tesseract, on this device"]
    LR --> LT["letter.js<br/>finds the loan in the words (pure, tested)"]
    UI --> AS["ask.js<br/>reads the words, works out the answer (pure, tested)"]
    AS --> ENG
    UI -- "only the question" --> W["ask/worker.mjs<br/>Cloudflare Worker"]
    W --> AI[("Workers AI<br/>Gemma 4")]
    UI --> G["guide.js<br/>English · ગુજરાતી · हिन्दी"]
    UI --> Y["sync.js<br/>copy on this device, changes waiting (pure, tested)"]
    Y --> C["cloud.js"]
    C -- "email + password" --> AUTH[("Supabase Auth")]
    C -- "saved calculations" --> DB[("Postgres<br/>row-level security")]
    UI -. "guest saves" .-> SS[("sessionStorage<br/>this tab only")]
    GH["GitHub Pages"] -. "static files" .-> UI
    SW["Service worker"] -. "offline cache" .-> UI
```

| Piece | What it does |
|---|---|
| **Hosting** | GitHub Pages. Every push to `main` runs the tests and then deploys ([workflow](../.github/workflows/deploy.yml)). |
| **Accounts** | [Supabase](https://supabase.com), which is open source (Postgres + Auth). The browser talks to it directly. [Row-level security](../supabase/schema.sql) lets each user read and change only their own rows. |
| **AI** | Letters are [read on the device](#reading-a-loan-letter). Questions are [understood by an open model](#asking-a-question) on Cloudflare's free plan, and answered on the device. |
| **Offline** | A service worker caches the app and checks for a newer version on each load when online. Saved calculations are kept on the device too and [sync later](#saving-without-a-connection). |
| **Libraries** | Chart.js 4.4.6 and supabase-js 2.120.1, bundled in `vendor/` (MIT). For loan letters, PDF.js 6.5.438 and Tesseract.js 7.0.0, bundled in `vendor/letter/` (Apache 2.0). |

## Tax on your loans

`Tax.loanTaxByYear` works out the tax saved on the loans in My loans for every tax year they run (India: April to March; US: calendar year). It uses the tax details and loan kinds entered in Strategy.

- **Each year** uses that year's rules. Years after the last one in `tax.js` repeat it and are marked projected. The saving is the tax with no loans minus the tax with them, so caps and phase-outs apply as they would on a return.
- **What counts:** interest is counted in the year it is paid. Interest added to a loan in a payment break isn't paid, so it isn't claimed. Principal repaid includes prepayments (India 80C).
- **Rules over time:** India's 80E education-loan interest is deductible for 8 years from the first. The US car-loan deduction stops after 2028.
- **India:** the other regime is run over the same years, so the card can compare total tax as well as what the loans save. It also reports home interest above the ₹2 lakh limit and principal with no 80C room.
- **US:** it reports years where the standard deduction beats itemising, and mortgage debt above $750,000.

## What if rates change?

`Calc.rateShock` moves every floating loan's rate by the slider's amount from a chosen date. Loans ticked as fixed are left alone.

- **What moves:** the rate in force on that date becomes rate + change. Rate changes already entered for later dates move by the same amount, so a planned rise or cut keeps its size. A loan starting later has its own rate moved. Rates never go below 0.
- **Two ways a bank can respond:** each loan is run with the EMI recalculated (same end date) and with the EMI kept (the end date moves). Each way is compared with the loan run under the same rule without the change, so the difference is only the rate change.
- **When the EMI can't be kept:** if the old EMI no longer covers the interest, the engine raises it, and the card says so.
- The slider, date and fixed-rate ticks are a what-if on top of My loans. They are not saved or put in links.
- The chart (extra interest from −3% to +5%) uses `Calc.rateShockCurve`, which runs the unchanged loans once. The app works it out in small chunks after the rest of the page, so typing stays quick.

## Switch lender?

`Calc.refinance` moves one loan to a new lender on a payment date (the 1st on or after the date picked) and compares that with staying.

- **The new loan** takes over what is owed after that day's payment, at the new rate, over the instalments left (or a term the user enters). It keeps the same way of paying and the loan's own prepayments from that day on. Rate changes entered for the old loan count only for staying.
- **Costs:** the processing fee and foreclosure charge (each a % of the amount moved) plus other one-off costs, paid up front.
- **Saving:** interest from the switch date if you stay, minus the new loan's interest and the costs. With a different term, the saving with the same end date is worked out too, so the card can separate the rate's effect from the term's.
- **Break-even:** the payment after which the running saving stays at or above zero.
- **Break-even rate:** the highest new rate that still saves anything. The saving falls almost in a straight line as the rate rises, so false position (Illinois) finds it in a few runs.
- Like the rate card, the offer details are a what-if: not saved or put in links.

## Dashboard and sections

- **The dashboard** has no inputs or saved data. Each calculator's `run` returns its result as `facts`, and `dashRender` in `app.js` lays them out. Strategy is run again first, because it uses the loans.
- **"Example numbers"** compares a calculator's inputs, ignoring dates, with the ones it starts with (`examples`).
- **My loans** is split into sections. Each card has `data-in="…"`, and `showView` hides the others with the class `off`. That is separate from `hidden`, which cards use when they have nothing to show. To add a section, add a button to `.views` and cards with the same name.
- Printing My loans prints the open section and the schedule.

## Today's money

- **The switch** (`[data-real]`, one in each calculator) and the inflation rate are shared by every calculator and kept in `localStorage` (`cic.real`, `cic.inflation`). They change how amounts are shown, so they are not part of a saved calculation or a shared link. The Goal planner uses its own inflation rate.
- **The maths** is in `calc.js`: `priceLevel` is `(1 + inflation) ^ years`. Every deposit, payment and balance is divided by the price level on its own date, then added up. Amounts in the past are left as they are.
- **For savings**, "growth after inflation" is the converted balance less the converted deposits, so it is negative when prices rise faster than the money grows.
- **Never converted:** amounts someone has to pay, such as the next payment, the EMI, loan schedules and reminders. When adding a figure, mark it with "in today's money" if it is converted.

## Summary PDF

`reportData` in `app.js` collects the last results of My loans and Strategy as finished words and amounts. `report.js` draws them and makes the file. There is no PDF library and no server.

- **One drawing for both:** `draw` paints the page on a canvas. That canvas is the preview, and its picture (a JPEG at 240 dots an inch) is what goes in the PDF, so the two can't differ.
- **Why a picture:** the fonts built into PDF have no ₹, Gujarati or Hindi, and embedding fonts for every script would be large. The words are added again as invisible text, using a font of empty glyphs, so they can be searched, copied and read aloud.
- **Always one page:** `draw` leaves out the last steps and then the last loans until everything fits, and the page says how many are left out. The total always counts every loan. The chart takes the space that is left.
- **Paper:** Letter for US and Canadian devices, A4 for everyone else.
- **Amounts** are the actual ones, never in today's money.
- **Steps** are read from the What to do list, so the page uses the same words as the screen.
- **Examples:** a page made from example loans is marked "Example numbers". Someone's own loans are not shown next to a plan made from example savings unless they tick the box.
- The name typed on the page is kept in `localStorage` (`cic.reportName`), not in saves or links.

## Reading a loan letter

`letter-read.js` gets the words out of a file, with where each stands on the page. `letter.js` finds the loan in them. `app.js` shows what was found, and adds nothing until the person presses **Add to My loans**. Nothing is sent to a server: the file never leaves the device.

**Getting the words**

- **A PDF with text** is read by [PDF.js](https://mozilla.github.io/pdf.js/), up to 40 pages. A locked one asks for its password.
- **A picture, or a PDF page that is one,** is read by [Tesseract](https://tesseract.projectnaptha.com/), up to 6 pages. It stops early once the details fit the EMI.
- **Pictures are tidied first:** turned straight (up to 10°), the light evened out, and the ruled lines of tables removed. The last matters most, because Tesseract skips words inside boxes.
- **Languages:** English, Hindi and Gujarati in the apps, and on the website when the currency is ₹ or the device is on Indian time. Otherwise English only, which is a smaller download.

**Finding the loan**

- **Rows again:** words are put back into lines by position, so a table's name and value meet even if the PDF stores them apart. A value can be beside its name, below it or on the next line.
- **The EMI decides.** A letter has many amounts and rates (fees, penal interest, APR). Of all the likely ones, the set whose EMI is the one in the letter wins, and the page says that it matches.
- **One missing detail** is worked out from the EMI and the other two, and marked as such.
- **Start date:** the day the money was paid out. Without it, a month before the first EMI, or else the date on the letter.
- **Rupees:** if the letter is in rupees, 05/06/2025 is 5 June whatever the device is set to. If only the example loans were there, the currency changes to ₹ when the loan is added.

To support other wording, add it to `NAMES` in `letter.js`, or to `NOT` for words that mean something else (such as a fee), and add a case to `web/tests/letter.test.js`. All test letters are made up: don't put a real one in the repository.

**The files** are in `vendor/letter/` and load only when a letter is opened. The service worker keeps them in a cache of their own, `READER` in `sw.js`, so an update of the app doesn't download them again. When one of them changes, raise `READER` too. Their versions and licenses are in [`LICENSE.md`](../web/public/vendor/letter/LICENSE.md) there. The `.traineddata` files are gzipped without saying so in their names, because Android's build tools would unpack a `.gz`.

## Asking a question

The AI only sorts the question. It says which kind it is, and which words in it are the amount, the rate, the time and the loan. The device does the rest, with the same `calc.js` as every other page.

```mermaid
sequenceDiagram
    actor P as Person
    participant A as The app, on the device
    participant W as ask/worker.mjs, on Cloudflare
    participant M as Gemma 4, on Workers AI
    P->>A: What if I pay 5,000 extra a month on my home loan?
    A->>W: only the question
    W->>M: the question and how to sort it
    M-->>W: kind: extra, monthly: “5,000”, loan: “home loan”
    W-->>A: the same, without any words that aren't in the question
    Note over A: ask.js reads “5,000”, finds the home loan,<br/>and calc.js works out both schedules
    A-->>P: Interest saved, the new debt-free date, and what was understood
```

**Why it is done this way**

- **No made-up numbers.** Language models are unreliable at sums. This one does none, and `clean()` in `questions.mjs` drops any amount, rate, time or loan that isn't in the question.
- **Private.** The service never gets the loans, so it can't leak them. Nothing is stored or logged, and Cloudflare [doesn't train on it](https://developers.cloudflare.com/workers-ai/platform/data-usage/).
- **Hard to misuse.** It returns only a kind from a fixed list and words copied from the question, so it is no use as a free chatbot.
- **Cheap.** The model's answer is a few words, so a question uses about 10 units.

**The limits**

| Limit | What happens |
|---|---|
| [10,000 units a day](https://developers.cloudflare.com/workers-ai/platform/pricing/), free, for everyone together. Roughly 900 questions; this is worked out from the prices, not measured. | Questions fail until midnight UTC, and the app says so. The free plan is never billed. |
| 10 questions a minute for one person (`ratelimits` in `wrangler.jsonc`) | The app asks them to wait a minute |
| 300 letters in a question | The box takes no more |
| Only the sites in `SITES` | Other websites get an error. This stops their pages, not a program that pretends to be one; the limit per person is for that. |

**On the device**

- **Reading the words:** `ask.js` reads “2.5 lakh”, “30k”, “ढाई लाख”, “૫૦ હજાર”, “half a percent”, “by March 2030” and “next year”. If it can't read one that it needs, it asks for it.
- **What the AI left out:** the model sometimes misses a rate, or how long a new loan is for. If the question has only one, `fill()` uses it. It doesn't for a percentage that may be inflation, tax or a yearly increase.
- **The language** of the answer follows the script of the question: Devanagari, Gujarati, or English for the rest.
- **The suggested questions** already have their kind and numbers, so they need no AI and no connection.
- **Nothing is kept:** the questions and answers are only in the page's memory.

**To add a kind of question,** add it to `KINDS` and `EXAMPLES` in `ask/questions.mjs` and its answer to `ask.js`, with a test in `web/tests/ask.test.js`. Then put the service up again.

**To see how well it understands,** send it real questions. There are 50 in the three languages, none of them among the examples the AI is given:

```bash
node ask/check.mjs https://loan-questions.<you>.workers.dev       # 10 of them, a few seconds
node ask/check.mjs https://loan-questions.<you>.workers.dev all   # all 50, about 5 minutes
```

## Payment reminders

`reminders.js` turns the My loans schedule into a calendar file (`.ics`), made in the browser. A calendar file rather than web push: push needs a server that is always running and knows everyone's payment dates and amounts, and on iPhones works only for installed apps.

- **Each reminder** is a 15-minute entry on the chosen day and time, with an alert at its start. Times carry no time zone, so 9:00 stays 9:00 wherever the user is. Google Calendar may use its own alert time.
- **The day** is a number of days before the payment, or a day of the month: the last one up to the payment, or the month's last day when it is shorter.
- **Left out:** months with nothing to pay (a payment break), and a payment whose reminder time has already passed, which the card points out.
- **Changes:** the app can't edit a calendar. Each payment keeps the same `UID`, with a rising `SEQUENCE`, but calendars differ in whether they replace the old entry. So what was exported is kept in `cic.remind` on the device, and the card says when it no longer matches.
- The settings are saved with the calculation (`remind`) only when reminders are on.
- Web apps installed on an iPhone can't download files, so there the file goes to the share sheet.

## SIP returns

- `sip` in `calc.js` runs `compound` three times, once for each yearly return, and puts the returns in order so the range is never upside down.
- **A yearly return is what a fund reports:** 12% turns 100 into 112 after a year. The monthly rate is `1.12 ^ (1/12) - 1`, not `12% / 12`, which would give a little more. Some SIP calculators use the second, so their figures are slightly higher.
- The first investment is made today, then one a month. Fund costs are assumed to be in the return already, and tax is not taken off.
- The three lines are smooth. They compare average returns and do not model good and bad years.

## Retirement

- `retire` in `calc.js` answers one of three questions (`ask`) at three yearly returns. `drawdown` walks month by month and stops at zero, unlike `compound`, which lets a balance go negative.
- **How long it lasts** counts the withdrawals that can be paid in full, up to 100 years. **How much to take out** and **how much is needed** come from `drawdownCost`, the cost today of a stream of rising withdrawals, so they are exact rather than searched for.
- Withdrawals are made at the start of each month and rise once a year. The same three returns are used before and after stopping work.
- **A bad first year** (`shock`) replaces the return in the first 12 months of withdrawals. The page always shows the other kind of first year beside the answer.
- Monthly figures use the true yearly return, as in SIP returns. The tests check the results against `compound` and `sip`.

## Goal planner

`Calc.goal` finds the monthly saving that reaches an amount by a date. It runs the Savings engine (`Calc.compound`), so entering its answer in Savings gives the goal back.

- **The goal** is entered in today's money and grows with inflation: goal × (1 + inflation)^years.
- **The answer is exact, not searched for.** The end balance is a straight line in the monthly saving, so one run saving nothing and one run saving 1 a month give it: (goal − balance saving nothing) ÷ (extra balance per 1 a month). This also holds when the saving rises each year.
- **Timing:** it starts today, with the first saving a month from now. Only whole months up to the date count, for both growth and inflation. A saved goal is worked out again from the day it is opened, so update "Already saved" then.
- Returns are compounded monthly, before tax.

## Strategy and tax

`strategy.js` simulates three paths month by month, on the 1st of each month, until the last loan would end as things stand:

| Path | Spare money goes to |
|---|---|
| **As now** | Savings at the "spare cash" rate |
| **Suggested plan** | Prepaying the costliest loan after tax, when that beats the safe after-tax savings rate. Afterwards (or when prepaying isn't worth it) it is invested like the next path. |
| **Invest instead** | The market, at the expected return the user enters |

Spare money is the monthly surplus, plus any EMI a path no longer pays because a loan has finished. Every path gets the same budget, so they can be compared fairly.

- **Loans** run through the exact daily-interest engine (`Calc.dailyLoan`), with the plan's prepayments as lump sums.
- **Investments** compound monthly at after-tax rates.
  - An FD is closed early only if the prepayment it buys now outgrows the FD by maturity, after the penalty, by at least 1%.
  - Market investments are used only if the user allows it and they are expected to earn less than the loan costs.
  - Money lent that is marked "not sure" is left out.
- **Steps:** each one-off step shows what it saves on its own: the loan is run with just that step's prepayments.
- **Costliest first or smallest first:** `Strategy.compareOrders` runs the suggested plan with spare money sent to the costliest loan after tax (the "avalanche") and to the smallest balance (the "snowball"). It compares the interest (after the tax it saves), the debt-free date and when each loan is closed. The order not chosen runs only the plan path. The card shows only when two or more loans would be prepaid.
- **Applying the plan:** "Add these prepayments to My loans" writes the plan's prepayments to My loans, marked `plan: true`. Strategy ignores marked prepayments when it plans, so applying again replaces them rather than doubling up.

`tax.js` estimates one person's income tax:
- **India:** new and old regimes; slabs, standard deduction, 87A rebate with marginal relief, surcharge, 4% cess, equity capital gains; home-loan interest (₹2 lakh, self-occupied) and principal (80C), education-loan interest, savings interest.
- **US:** federal brackets for single, married filing jointly and head of household; standard vs itemized deduction; SALT cap with its phase-down; mortgage interest on up to $750,000; student-loan and car-loan interest deductions; long-term capital gains bands; NIIT; a flat state rate.

Each loan's effective rate is its rate × (1 − the tax lost if its interest went down a little), which is what a prepayment does. Each year's tax saving on loan interest uses that year's rules.

| Years | Source |
|---|---|
| US 2026, 2027 | IRS Rev. Proc. 2025-32 and 2026-35 |
| US 2023–2025 | Rev. Proc. 2022-38, 2023-34 and 2024-40, with the 2025 standard deduction from P.L. 119-21 |
| US 2028 | Projected: repeats 2027, with the SALT cap set by law |
| India FY 2023-24 to 2026-27 | Finance Acts and incometax.gov.in. Budget 2026 changed no slabs, and the Income-tax Act, 2025 renumbers sections from tax year 2026-27. |
| India 2027-28, 2028-29 | Projected: repeat 2026-27 |

To update a year, edit the tables at the top of `tax.js`, mark it `final`, and add a test in `web/tests/tax.test.js`.

## Where saves go

```mermaid
flowchart TD
    S[Save] --> Q{Signed in?}
    Q -- yes --> A[("Account<br/>kept, on every device")]
    Q -- no --> W["Warning: temporary<br/>offer to create an account"]
    W -- "save anyway" --> T[("This tab only<br/>sessionStorage")]
    W -- "create account / sign in" --> T
    T -- "on sign-in" --> A
```

- **Signed in:** saves go to the `calculations` table, by way of a [copy on this device](#saving-without-a-connection).
- **Guest** (accounts turned on but not signed in): saves go to `sessionStorage` and are lost when the tab closes. A guest bar, the save dialog, a "temporary" editing bar and a leave-page prompt all say so. Signing in moves them into the account.
- **Guest in the Android or iPhone app, or opened from the Home Screen:** saves go to `localStorage` and stay on that phone until the app is removed. Phones close apps by themselves, so a rule tied to closing would lose work. Signing in moves them into the account here too.
- **Accounts turned off** (`js/config.js` blank): saves go to `localStorage` as before. Older browser saves still appear under *On this device* and can be moved into an account.

### Saving without a connection

`sync.js` keeps the account's calculations in `localStorage` (`cic.account.` + the user's id). A save, new name or delete changes that copy first, marked as waiting, and is then sent. `app.js` syncs when the page opens, when the connection returns, when the page comes back into view and after every change. While something can't be sent, it tries again after 5 seconds, then less often, up to once a minute. This only happens while the page or app is open.

- **New calculations** get their id on the device. If the server's answer is lost, sending again finds the same id, so nothing is saved twice.
- **Changes made on another device** are noticed by `updated_at`: a change is only accepted if the row is still the version it was made to. Otherwise both are kept, and the one that was waiting becomes "… (copy)". The same goes for saving over a calculation that changed after it was opened.
- **Deleted on one device, changed on the other:** the changed one stays.
- **Refused by the server** (too big, for example): it stays on the device with the reason, and the rest is still sent. **Refresh** on the Saved page tries it again.
- **The login** lasts an hour and is renewed in the background. When it runs out without a connection, `cloud.js` still shows who is signed in, and renews it before the next sync.
- **Signing out** deletes the copy, and asks first if something is still waiting. Without a connection the server can't be told, so the login is forgotten on this device only. If the server ends the login, only the waiting changes stay, and only that user's next sign-in here sees or sends them.
- **Two tabs** share the copy and take turns to send ([Web Locks](https://developer.mozilla.org/docs/Web/API/Web_Locks_API)).

Safari can clear a website's storage when it hasn't been opened for a week, so a change that waits there longer than that can be lost. The apps don't have this limit.

## Staying on the same page

A refresh keeps the page that was open and the numbers in it. The open page is kept in `sessionStorage`, so two browser tabs don't affect each other, and in `localStorage` for the next visit. A shared link (`#c=…&d=…`) is used once and then removed from the address; otherwise each refresh would bring back the link's page and numbers. **Copy link** doesn't change the address.

## The menu and wide screens

There is one menu (`#menu`) for every screen. From 80em wide (1280px, more with larger text) it stands beside the page, and ☰ hides it with `.menu-off`, kept as `cic.menu`. Below that it slides over the page with `.menu-on`. While it is open like that, the page behind can't be scrolled or reached, and Esc, a tap beside it or Android's back button closes it. The width is set in both `styles.css` and `app.js`.

The results respond to the room the page has, not the size of the window, so they are the same whether the menu is open or a window is narrower. From 1420px the main result sits beside its figures and cards marked `half` pair up. From 1600px so do a chart and its table, marked `pair`.

## Light and dark

The theme follows the device until the button in the menu is used, then the choice is kept in `cic.theme`. Some phone browsers darken light pages by themselves when the phone is in dark mode. The light theme sets `color-scheme: only light` to opt out of that; plain `light` doesn't.

## The tour

`js/tour.js` holds the steps (page, element to highlight, whether to show the menu), their text in three languages, and the code that shows them. `app.js` decides when to offer it.

- **Who sees it:** someone opening the app for the first time. It waits when they arrive by a shared link or an email link, and is offered on their next visit.
- **Finished or skipped:** kept as `cic.tour` in `localStorage`. Signed in, it is also kept in the Supabase user's metadata, so it isn't offered again on another device. No table is needed.
- **Again:** **Take the tour**, in the menu and in the Guide, always starts it.
- When you add a feature, add a step to `STEPS` and its text to each language; `web/tests/tour.test.js` checks they match.

## The maths

| | |
|---|---|
| Daily interest | balance × rate ÷ 365 (366 or 360 can be chosen) for each day, at the rate in force that day. The start date counts. |
| Payment date | The 1st of each month, for the days of the month before. The first payment covers a broken period, so it is interest only. |
| EMI | P × r × (1+r)ⁿ ÷ ((1+r)ⁿ − 1), where r is the yearly rate ÷ 12. Each month's interest uses the actual days, and the last instalment clears what is left. |
| Rate change | Applies from its date. The EMI is either recalculated (keeping the end date) or kept the same (so the end date moves). |
| Prepayment | Reduces the principal from that day. Then either the EMI is kept and the loan ends sooner, or the end date is kept and the EMI goes down. |
| Step-up EMI | The EMI rises by a set % every 12 instalments. Either the first EMI is lowered so the end date stays (P ÷ Σ (1+g)^⌊j/12⌋ ÷ (1+r)^(j+1)), or it starts at the usual EMI and the loan ends sooner. A reset after a prepayment or rate change keeps the step pattern. If a stepped EMI is below the interest, the rest is added to the loan, with a warning. |
| Payment break | A break of N months before the instalments start (a moratorium). Either nothing is paid and each month's interest is added to the loan, or only the interest is paid. The EMI is worked out on what is owed when the break ends, and the term is the instalments after it. Interest added to the loan is kept apart from interest paid (`added` on each period), so payments always equal interest paid plus principal. |
| Compound savings | Simulated event by event. Interest accrues between events and is added at each compounding date. |
| Loan solver | Standard amortisation, with the rate solved by bisection. |

## Run it locally

```bash
npm start   # then open http://localhost:8000 (Node 20+)
npm test    # the maths, and that the files fit together
```

### Test it in a browser

These tests use the app the way a person would: they open it, press buttons, type, and read the answers. They cover every page, saving, accounts, syncing, copied links, downloads, the tour, and working offline.

```bash
npm install                                # once; uses the Chrome you have installed
npm run setup:iphone                       # once, for Safari's engine; without it, the iphone tests are left out
npm run test:e2e                           # as a computer, an Android phone and an iPhone, about 4 minutes
npm run test:e2e -- --project=computer     # only one of them: computer, android or iphone
npm run test:e2e -- saving                 # only the files whose name contains this
npm run test:e2e -- --headed --workers=1   # watch it happen
```

The tests are in [`web/tests/e2e/`](../web/tests/e2e). `app.js` there holds what they share: the date is always 28 December 2026, accounts and questions are answered by stand-ins so nothing reaches Supabase or Cloudflare, and a test fails if the page has an error, asks for a missing file, or contacts another website. The expected amounts were worked out separately from the app's own code.

They run on every pull request ([workflow](../.github/workflows/browser.yml)). If one fails there, its picture and recording are at the bottom of the run.

### Check the layout

After changing styles, forms or wording, run the layout audit. It opens the app in Chrome at 21 widths (280 to 1920px), with huge amounts, long names, invalid inputs, large text, guest and signed in, and through every tour step. It reports sideways scroll, broken numbers, cut-off text, dates and dropdowns, and overlaps.

```bash
npm install                  # once; uses the Chrome you have installed
npm run layout               # everything, about 3 minutes
npm run layout -- tabs-big   # only parts whose name contains this
npm run layout -- --safari   # in Safari's engine, as on an iPhone (see APPS.md)
```

It exits with 1 if it finds anything. It also runs on every pull request ([workflow](../.github/workflows/layout.yml)), in three jobs, with the fonts in `web/tests/layout/fonts.conf`. It doesn't reach Supabase, or cover printing, text inside charts, or other browsers.

## Turn on accounts (optional)

The app runs without accounts until `js/config.js` is filled in.

1. Create a project at [supabase.com](https://supabase.com) (the free tier is fine), or [self-host](https://supabase.com/docs/guides/self-hosting).
2. In **SQL Editor → New query**, paste [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**.
3. In **Authentication → Sign In / Providers → Email**, keep **Confirm email** on and set the minimum password length to **8**.
4. In **Authentication → URL Configuration**, set the Site URL to your site (for example `https://<you>.github.io/interest-calculator/`). Add `https://<you>.github.io/interest-calculator/**` under Redirect URLs.
5. In **Authentication → Emails → SMTP Settings**, connect your own email provider (a Gmail app password, Resend, Brevo, SES…). The built-in mailer only reaches your project team.
6. In **Project Settings → API Keys**, copy the Project URL and the **publishable / anon** key into [`js/config.js`](../web/public/js/config.js). Never use the `service_role` / secret key.

**Upgrading an existing project:** run each file in [`supabase/migrations/`](../supabase/migrations) once in the SQL Editor. `2026-12-20_strategy_type.sql` lets accounts save the Strategy tab, `2026-12-27_goal_type.sql` the Goal planner, `2026-12-27_sip_type.sql` SIP returns, and `2026-12-27_type_retire.sql` Retirement. Each one allows everything before it, so the last is enough. Name new files so they sort last: running an older one afterwards would block the newer types.

## Turn on questions (optional)

Ask AI isn't shown until `askUrl` in `js/config.js` is filled in. The service behind it is in [`ask/`](../ask) and needs a free Cloudflare account.

1. Create an account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up) and confirm the email. Stay on the **Free** plan: there, questions stop when the daily units run out. On the paid plan they would be billed instead.
2. If your site isn't `harshalgala.github.io`, put its address in `SITES` in [`ask/wrangler.jsonc`](../ask/wrangler.jsonc).
3. Put the service up. The first command opens the browser to sign in. The second may ask you to choose a name for your `workers.dev` address.

   ```bash
   cd ask
   npx wrangler@4 login
   npx wrangler@4 deploy
   ```

4. It prints an address, such as `https://loan-questions.<you>.workers.dev`. A new one can take some minutes to start working. Check that it understands: `node check.mjs <that address>`.
5. Put the address in `askUrl` in [`js/config.js`](../web/public/js/config.js), and raise `VERSION` in `sw.js`. It isn't a secret.

The units used today are in the Cloudflare dashboard, under **Workers AI**.

## Project structure

```
web/                    The web app
  public/               What is on the website, and inside both apps
    index.html          The frame: top bar, menu, and the save, summary and sign-in dialogs
    js/pages/           One file for each page in the menu, with its form and results
    css/styles.css      Styling (light/dark, phone, print)
    js/calc.js          Maths engine: savings, goals, loans, simple, daily multi-loan, rate what-if, switching lender
    js/strategy.js      Pay-off plan: loans + investments, three paths compared
    js/reminders.js     Payment reminders as a calendar file
    js/report.js        Summary PDF: draws the page and makes the file
    js/letter-read.js   Loan letters: gets the words out of a PDF or picture
    js/letter.js        Loan letters: finds the loan in the words
    js/ask.js           Ask AI: reads the words of a question and works out the answer
    js/tax.js           India and US income tax estimates by year, and tax saved on loans
    js/app.js           UI: inputs, charts, tables, saving, accounts
    js/tour.js          Step-by-step tour of every feature, in the same languages
    js/guide.js         Guide text in English, Gujarati and Hindi
    js/cloud.js         Accounts and saved calculations (Supabase)
    js/sync.js          The account's calculations on this device, and what waits to be sent
    js/config.js        Supabase URL + publishable key (blank = no accounts), and the questions service (blank = no Ask AI)
    js/native.js        What is different inside the apps
    vendor/             Chart.js, supabase-js (bundled, MIT)
    vendor/letter/      PDF.js, Tesseract and its languages (bundled, Apache 2.0)
    sw.js               Service worker (offline); bump VERSION on each release
  tests/                Tests of the maths and the files (node --test)
  tests/e2e/            Browser tests (see Test it in a browser)
  tests/layout/         Layout audit (see Check the layout)
  tests/iphone/         Preview and checks of the pages as the iPhone app shows them
  serve.js              A small local web server (npm start)
android/                The Android app (see ANDROID.md)
ios/                    The iPhone and iPad app (see IOS.md)
ask/                    The service behind Ask AI, for Cloudflare Workers
  questions.mjs         What the AI is asked to do, and what is kept of its answer
  worker.mjs            Takes a question and returns what kind it is
  check.mjs             How well the real AI understands
supabase/schema.sql     Table + row-level security policies, used by all three
supabase/migrations/    One-off upgrades for existing projects
docs/                   These pages and their screenshots
.github/workflows/      Tests, browser tests, layout audit, Android and iPhone builds, and publishing the website
package.json            Commands for all of this (npm run)
```

When you change a file in `web/public`, bump `VERSION` in `sw.js` so installed copies pick up the update.

**Adding a page:** put its markup in `js/pages/<name>.js`, like the others there. Then add its button to the menu and its script to `index.html`, the file to `ASSETS` in `sw.js`, and its calculator to `app.js`. `npm test` tells you if one of these is missing. The markup is plain HTML inside a JavaScript string, so don't use a backtick or `${` in it.
