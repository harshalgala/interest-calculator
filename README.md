# Interest & Loan Calculator

[![Deploy](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml)
![Works offline](https://img.shields.io/badge/PWA-works%20offline-1f9e7a)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Savings, loans and EMIs, worked out to the day.**

Add all your loans and see exactly what is due on the 1st of each month. Compare interest-only with EMI, and plan for prepayments and rate changes. Add your savings, FDs, investments and bonuses to get a plan for paying the loans off faster, with taxes for India and the US taken into account. Your calculations can be saved to a free account and opened on any device.

### ▶ [Open the calculator](https://harshalgala.github.io/interest-calculator/)

![Dashboard: the next payment, what is owed, the debt-free date and how the plans are doing](docs/screenshots/dashboard.png)

## Features

- **Dashboard:** your next payment, what you owe, your debt-free date and how your plans are doing, on one page. Each card opens the calculator behind it.
- **Summary PDF:** one clean page with your loans and your payoff plan, to download, print or send. It is made on your device, so nothing is uploaded.
- **My loans:** one or many loans, with interest charged daily on exact calendar days and paid on the 1st. Each loan can be interest only or EMI, with prepayments and rate changes from any date, an EMI that steps up each year, and a payment break (moratorium) at the start. Its results are in sections: Overview, Schedule, Tax, Rate changes, Switch lender and Reminders. **Tax on your loans** shows the tax each loan saves, tax year by tax year, for India and the US. A **What if rates change?** slider shows what a rise or cut in floating rates would do: a new EMI, or a later end date if the EMI stays the same. **Switch lender?** compares moving a loan to a lower rate with staying, after fees, and shows when switching pays for itself.
- **Payment reminders:** put each EMI or interest payment in your phone or computer calendar, with the amount and an alert. You choose whether to be reminded, on which date and at what time, and the app tells you when the reminders are out of date.
- **Strategy:** a pay-off plan that uses your savings, FDs, investments and the money coming in. Each loan and investment is compared after tax (India or US, with a tax year you choose), and the plan can be added to My loans in one click.
- **EMI calculator:** work out an EMI, or solve for the amount, rate or term. Covers extra repayments, offset savings, interest-only periods and fees.
- **Savings:** compound growth with regular deposits or withdrawals, yearly step-ups and lump sums.
- **SIP returns:** what a monthly mutual fund investment could grow to, as a range. You enter a pessimistic, an expected and an optimistic yearly return, and can raise the monthly amount each year.
- **Goal planner:** the Savings tab in reverse. Enter an amount, a date and what you have so far, and see how much to save each month, with inflation counted. The saving can rise a little each year.
- **Retirement:** living off your savings (a systematic withdrawal plan, or FIRE). See how long the money lasts, how much you can take out each month, or how much you need to stop working, at three returns and with a bad first year.
- **Today’s money:** one switch takes out inflation and shows what future amounts are worth now, in every calculator. What you have to pay is never changed.
- **Simple interest:** a quick P × R × T, compared with compounding.
- **Saved:** named calculations in your account that you can open, change and save again.
- **Tour:** new users are shown around every feature, one step at a time. It can be skipped, and the **?** button starts it again at any time.
- **Guide:** short help in **English, ગુજરાતી and हिन्दी**.

Each calculator has a schedule, CSV export, print to PDF and share-by-link. The calculators are tabs; the currency, **Saved**, **Guide**, the tour and the theme are always at the top right. You can choose from 14 currencies (₹ uses lakh and crore). It has light and dark themes, works on phones and can be installed as an app.

## How a month is worked out

Interest is charged **every day** on what you owe, **counting the start date**. It is paid on the **1st** for the month before. A rate change applies **from its date**, so that month is split between the old and new rates.

Here is an example. A ₹10,00,000 home loan at 10% starts on 21 Nov, and its rate rises to 15% on 21 Dec. A ₹5,00,000 top-up at 5% starts on 11 Dec. They are on EMIs for 120 and 60 months.

| Due | Home loan | Top-up loan | **Total** |
|---|---|---|---|
| 1 Dec | 10 days of interest | not started | **₹2,739.73** |
| 1 Jan | 20 days at 10% and 11 days at 15%, plus principal | 21 days of interest | **₹17,571.86** |
| 1 Feb | EMI | first EMI | **₹25,569.12** |

![My loans: two loans added up, with the payment due on 1 Jan](docs/screenshots/my-loans.png)

| Interest only or EMI, side by side | What you pay each month |
|---|---|
| ![Comparison of interest only and EMI](docs/screenshots/compare.png) | ![Interest and principal in each payment](docs/screenshots/charts.png) |

## A range for mutual funds

Markets don't pay a fixed rate, so one number would promise too much. The SIP returns tab takes three yearly returns and shows all three results, with the range between them shaded on the chart.

For example, ₹5,000 a month for 10 years is ₹6,00,000 invested. At 5%, 10% and 15% a year it becomes ₹7,74,960.28, **₹10,07,288.00** or ₹13,15,090.93. The returns are your own guesses, after the fund's costs and before tax, and nothing is guaranteed.

![SIP returns: the pessimistic, expected and optimistic values, and the range over time](docs/screenshots/sip-returns.png)

## Saving for a goal

Enter the amount you want in today's money and the date you need it. The goal planner raises the amount for inflation, counts what you have already saved and the return you expect, and tells you what to save each month.

For example, ₹10,00,000 in 10 years at 5% inflation becomes ₹16,28,894.63. With ₹1,00,000 already saved and a 10% return, that takes **₹6,630.33 a month**.

![Goal planner: the monthly saving, and savings and growth meeting the goal](docs/screenshots/goal-planner.png)

## Living off your savings

The Retirement tab answers three questions: how long your money will last, how much you can take out each month, and how much you need before you stop working. Withdrawals go up each year with prices, and the answer is shown at three yearly returns.

For example, you have ₹1,00,00,000 and take out ₹50,000 a month, rising 5% a year. At a 5% return it lasts 17 years, and at 10% it lasts **33 years and 7 months**. If markets fall 20% in the first year, that drops to 18 years and 9 months. Tax is not taken off, and nothing is guaranteed.

![Retirement: how long the money lasts at three returns, and what is left over time](docs/screenshots/retirement.png)

## What it's worth in today's money

Prices rise, so an amount ten years from now buys less than it does today. Turn on **Show in today's money** and set the inflation you expect. Totals, balances and charts are converted, each amount on its own date.

For example, ₹10,000 with ₹100 added each month at 5% grows to ₹31,998.32 in 10 years. With prices also rising 5% a year, that buys what **₹19,644.19** buys now. Your next payment, EMI, loan schedules and reminders always show the amount you'll really pay.

![Savings in today's money: the future value, growth after inflation and the balance over time](docs/screenshots/todays-money.png)

## Reminders for each payment

Open **Reminders** in My loans, turn on **Remind me** and choose when: a few days before, or a date you pick, at any time of day. The app makes a calendar file (`.ics`) with one reminder for each payment, for all your loans together or each on its own. It works with the calendar on your phone or computer, and your loan details are not sent to a server to do it.

![Payment reminders: the date, time and number of payments, with the first three listed](docs/screenshots/reminders.png)

## A plan for paying off faster

List what you own and what's coming in: savings, fixed deposits or CDs, recurring deposits, mutual funds and stocks, PPF and bonds, money you lent, a bonus. The Strategy tab then works out what to do with it:
- It keeps an emergency fund aside.
- It compares every rate after tax. An FD at 5% earns about 3.5% after 30% tax, less than a 10% loan costs.
- It sends spare money to the costliest loan first, and shows how that compares with paying the smallest loan first: the interest each way, and when each loan is closed.
- It works out whether closing an FD early is worth the penalty.
- It compares three paths: carrying on as now, the plan, and investing the money instead.

Tax rules cover **India** (old and new regimes, FY 2023-24 to 2028-29) and the **US** (federal brackets, standard vs itemized, SALT cap, student- and car-loan interest, 2023 to 2028). Years not yet announced are marked as projected. All figures are estimates, not a quote or tax advice.

| What to do, step by step | Every rate after tax, and three ways compared |
|---|---|
| ![Strategy: suggested steps with what each saves](docs/screenshots/strategy.png) | ![Rate ladder and comparison of as now, the plan and investing instead](docs/screenshots/strategy-compare.png) |

## One page to share

**Summary PDF** puts the loans and the plan on a single page: what is owed, the next payment, each loan, what the plan saves, the steps to follow, and the debt over time with and without the plan. The button is on the Dashboard and at the bottom of My loans and Strategy.

You see the page before you save it. You can add a name, or leave the plan out. On a phone you can send it straight to another app.

![Summary PDF: a preview of the page with the loans, the plan and the debt over time](docs/screenshots/summary-pdf.png)

## Guest or signed in

Everything works without an account. A guest's saves are **temporary**: they disappear when the tab is closed, and the app says so clearly before saving. With a free account (email and password, confirmed by email), your saves are kept and available on any device. Any temporary saves move into the account when you sign in.

In the [Android and iPhone apps](docs/APPS.md), a guest's saves stay on that phone until the app is removed. The same account works in the apps and on the website.

| Saving as a guest | Your saved calculations |
|---|---|
| ![Guest save warning](docs/screenshots/guest-save.png) | ![Saved calculations in an account](docs/screenshots/saved.png) |

| Guide in Gujarati | Day-by-day view | On a phone |
|---|---|---|
| ![Guide in Gujarati](docs/screenshots/guide-gujarati.png) | ![Daily interest with the rate change](docs/screenshots/daily-view.png) | ![The dashboard on a phone](docs/screenshots/mobile.png) |

## For developers

| Folder | What is in it |
|---|---|
| [`web/`](web) | The web app (`public/`) and its tests |
| [`android/`](android) | The Android app, which contains the same web app |
| [`ios/`](ios) | The iPhone and iPad app, which contains the same web app |
| [`supabase/`](supabase) | The database for accounts, used by all three |
| [`docs/`](docs) | How it all works |

Plain HTML, CSS and JavaScript, with no build step. The architecture, the maths, running it locally and setting up accounts are covered in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**, and the Android and iPhone apps in **[docs/APPS.md](docs/APPS.md)**.

```bash
npm install       # once, for the tests
npm start         # the website, at http://localhost:8000
npm run iphone    # a preview of the iPhone app
npm run android   # the Android app, on a connected phone or emulator
npm test
```

## Disclaimer

Estimates for guidance only, not financial advice or an exact quote. Banks may round or count days differently, and tax figures use simplified rules, so check with your lender and a tax adviser.

## License

MIT. Chart.js and supabase-js are bundled under their MIT licenses (see `web/public/vendor/`). Inspired by the feature set of the Android app *Loan Calculator* by RK Apps. This is an independent project, not affiliated with RK Apps.
