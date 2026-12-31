# Every feature, with screenshots

[← Back to the README](../README.md) · [Open the calculator](https://harshalgala.github.io/interest-calculator/)

The website, the Android app and the iPhone app have the same calculators, so everything here applies to all three.

**Loans**
- [Dashboard](#dashboard)
- [Ask AI](#ask-ai)
- [My loans](#my-loans)
- [Reading a loan letter](#reading-a-loan-letter)
- [Tax, rate changes and switching lender](#tax-rate-changes-and-switching-lender)
- [Payment reminders](#payment-reminders)
- [Strategy: paying off faster](#strategy-paying-off-faster)
- [Summary PDF](#summary-pdf)
- [EMI calculator](#emi-calculator)

**Savings**
- [Savings and simple interest](#savings-and-simple-interest)
- [SIP returns](#sip-returns)
- [Goal planner](#goal-planner)
- [Retirement](#retirement)
- [Today's money](#todays-money)

**Using the app**
- [Finding your way around](#finding-your-way-around)
- [Saving your work](#saving-your-work)
- [Guide, tour and languages](#guide-tour-and-languages)
- [On a phone](#on-a-phone)

## Dashboard

Your next payment, what you owe, your debt-free date and how your plans are doing, on one page. Each card opens the calculator behind it.

![Dashboard: the next payment, what is owed, the debt-free date and how the plans are doing](screenshots/dashboard.png)

## Ask AI

Ask about your loans and savings the way you'd ask a person, in English, हिन्दी, ગુજરાતી or a mix. The answer comes in the same language. Hindi or Gujarati typed in English letters is understood too, and answered in English.

| In English | In Hindi |
|---|---|
| <img src="screenshots/ask-ai.png" width="300" alt="“What if I pay 5,000 extra a month on my home loan?”, answered with the interest saved and the new debt-free date"> | <img src="screenshots/ask-ai-hindi.png" width="300" alt="A question in Hindi about putting a bonus of 2 lakh in the home loan, answered in Hindi"> |

| You can ask about | For example |
|---|---|
| Paying extra each month, or a bonus | “What if I put 2 lakh in the car loan in March?” |
| Finishing by a date | “How much more to be done by 2030?” |
| Rates going up or down | “What if rates go up by half a percent?” |
| Moving to another bank | “SBI is offering 8.4%, should I move?” |
| Where you stand | “When is my next payment?” · “Which loan should I pay first?” |
| A new loan | “EMI for 20 lakh at 9% for 15 years” |
| Savings, a goal or retirement | “What will a 10,000 SIP become in 12 years?” |
| How the app works | “How do you work out the daily interest?” |

- **The maths isn't done by the AI.** It works out what you're asking, and the app works out the answer from the loans you entered. Above each answer you see what was understood. If that's wrong, ask in other words.
- **If something is missing, it asks,** such as which loan you mean. An answer can go straight into the right calculator.
- **Your privacy:** only your question is sent, never your loans. It isn't kept or used to train AI. The answers go when you close the page. Leave out names and account numbers.
- **It's free,** and everyone shares the same daily allowance. If it runs out, the suggested questions under the box still work, and you can type your own again the next day.
- **Without a connection,** the suggested questions work too.

It is in the Android and iPhone apps from version 1.2.0. It isn't a chat, and it doesn't give advice on what to buy or invest in.

## My loans

Add one loan or many, and see exactly what is due on the 1st of each month. Each loan can have:

- **Its own way of paying:** interest only, or EMI (principal and interest).
- **Prepayments and rate changes** from any date.
- **An EMI that steps up** each year.
- **A payment break** (moratorium) at the start.

### How a month is worked out

Interest is charged **every day** on what you owe, **counting the start date**. It is paid on the **1st** for the month before. A rate change applies **from its date**, so that month is split between the old and new rates.

Here is an example. A ₹10,00,000 home loan at 10% starts on 21 Nov, and its rate rises to 15% on 21 Dec. A ₹5,00,000 top-up at 5% starts on 11 Dec. They are on EMIs for 120 and 60 months.

| Due | Home loan | Top-up loan | **Total** |
|---|---|---|---|
| 1 Dec | 10 days of interest | not started | **₹2,739.73** |
| 1 Jan | 20 days at 10% and 11 days at 15%, plus principal | 21 days of interest | **₹17,571.86** |
| 1 Feb | EMI | first EMI | **₹25,569.12** |

![My loans: two loans added up, with the payment due on 1 Jan](screenshots/my-loans.png)

| Interest only or EMI, side by side | What you pay each month |
|---|---|
| ![Comparison of interest only and EMI](screenshots/compare.png) | ![Interest and principal in each payment](screenshots/charts.png) |

The day-by-day view shows where every amount comes from:

![Daily interest with the rate change](screenshots/daily-view.png)

## Reading a loan letter

Instead of typing a loan in, let the app read it from your bank's letter. Press **Fill in from a loan letter** in My loans, and choose the file. It finds the amount, the rate, the months and the start date.

You see what it found before anything is added, each with the words it came from. It also works out the EMI from those numbers. If that matches the EMI in your letter, the amount, rate and term were almost certainly read correctly. If not, it tells you to check them.

- **Which letters:** a sanction letter, a key facts statement or a loan statement, in English, हिन्दी or ગુજરાતી.
- **Which files:** the PDF from your bank works best, including one locked with a password. A scan also works, and so does a sharp photo taken from straight above in good light. A blurred or folded page may not.
- **Your privacy:** the letter is read on your device. It isn't uploaded or kept, and neither is its password.
- **How long it takes:** a PDF is quick. A scan or photo takes several seconds, and longer on an older phone.
- **Without a connection:** the Android and iPhone apps have the reader inside, from version 1.1.0. The website downloads it the first time you use it, about 2 MB for a PDF or 10 MB for a scan or photo, and then keeps it.

It reads one loan from each file. It doesn't read prepayments or rate changes, so add those yourself.

<img src="screenshots/loan-letter.png" width="360" alt="Reading a loan letter: the amount, rate, term and start date that were found, with the words they came from">

## Tax, rate changes and switching lender

The results in My loans are in sections: Overview, Schedule, Tax, Rate changes, Switch lender and Reminders.

- **Tax on your loans** shows the tax each loan saves, tax year by tax year, for India and the US.
- **What if rates change?** A slider shows what a rise or cut in floating rates would do: a new EMI, or a later end date if the EMI stays the same.
- **Switch lender?** compares moving a loan to a lower rate with staying, after fees, and shows when switching pays for itself.

## Payment reminders

Put each EMI or interest payment in your calendar, with the amount and an alert. Open **Reminders** in My loans, turn on **Remind me** and choose when: a few days before, or a date you pick, at any time of day. You can have one reminder for all your loans together, or one for each.

- **On the website,** you get a calendar file (`.ics`) to open on your phone or computer.
- **In the Android app,** the file opens in your calendar app.
- **In the iPhone app,** the reminders are added to your calendar directly.

Your loan details are not sent to a server to do this. If your loans change, the app tells you that the reminders are out of date.

![Payment reminders: the date, time and number of payments, with the first three listed](screenshots/reminders.png)

## Strategy: paying off faster

List what you own and what's coming in: savings, fixed deposits or CDs, recurring deposits, mutual funds and stocks, PPF and bonds, money you lent, a bonus. Strategy then works out what to do with it:

- It keeps an emergency fund aside.
- It compares every rate after tax. An FD at 5% earns about 3.5% after 30% tax, less than a 10% loan costs.
- It sends spare money to the costliest loan first, and shows how that compares with paying the smallest loan first: the interest each way, and when each loan is closed.
- It works out whether closing an FD early is worth the penalty.
- It compares three paths: carrying on as now, the plan, and investing the money instead.

One click adds the plan to My loans.

Tax rules cover **India** (old and new regimes, FY 2023-24 to 2028-29) and the **US** (federal brackets, standard vs itemized, SALT cap, student- and car-loan interest, 2023 to 2028). Years not yet announced are marked as projected. All figures are estimates, not a quote or tax advice.

| What to do, step by step | Every rate after tax, and three ways compared |
|---|---|
| ![Strategy: suggested steps with what each saves](screenshots/strategy.png) | ![Rate ladder and comparison of as now, the plan and investing instead](screenshots/strategy-compare.png) |

## Summary PDF

The loans and the plan on a single page: what is owed, the next payment, each loan, what the plan saves, the steps to follow, and the debt over time with and without the plan. The button is on the Dashboard and at the bottom of My loans and Strategy.

You see the page before you save it. You can add a name, or leave the plan out. It is made on your device, so nothing is uploaded. On a phone you can send it straight to another app.

![Summary PDF: a preview of the page with the loans, the plan and the debt over time](screenshots/summary-pdf.png)

## EMI calculator

For a loan you're thinking about. Work out the EMI, or solve for the amount, rate or term. It covers extra repayments, offset savings, interest-only periods and fees.

## Savings and simple interest

- **Savings** shows compound growth with regular deposits or withdrawals, yearly step-ups and lump sums.
- **Simple interest** is a quick P × R × T, compared with compounding.

## SIP returns

What a monthly mutual fund investment could grow to. Markets don't pay a fixed rate, so one number would promise too much. You enter a pessimistic, an expected and an optimistic yearly return and see all three results, with the range between them shaded on the chart. The monthly amount can rise each year.

For example, ₹5,000 a month for 10 years is ₹6,00,000 invested. At 5%, 10% and 15% a year it becomes ₹7,74,960.28, **₹10,07,288.00** or ₹13,15,090.93. The returns are your own guesses, after the fund's costs and before tax, and nothing is guaranteed.

![SIP returns: the pessimistic, expected and optimistic values, and the range over time](screenshots/sip-returns.png)

## Goal planner

The Savings calculator in reverse. Enter the amount you want in today's money and the date you need it. The planner raises the amount for inflation, counts what you have already saved and the return you expect, and tells you what to save each month. The saving can rise a little each year.

For example, ₹10,00,000 in 10 years at 5% inflation becomes ₹16,28,894.63. With ₹1,00,000 already saved and a 10% return, that takes **₹6,630.33 a month**.

![Goal planner: the monthly saving, and savings and growth meeting the goal](screenshots/goal-planner.png)

## Retirement

Living off your savings (a systematic withdrawal plan, or FIRE). It answers three questions: how long your money will last, how much you can take out each month, and how much you need before you stop working. Withdrawals go up each year with prices. The answer is shown at three yearly returns, and with a bad first year.

For example, you have ₹1,00,00,000 and take out ₹50,000 a month, rising 5% a year. At a 5% return it lasts 17 years, and at 10% it lasts **33 years and 7 months**. If markets fall 20% in the first year, that drops to 18 years and 9 months. Tax is not taken off, and nothing is guaranteed.

![Retirement: how long the money lasts at three returns, and what is left over time](screenshots/retirement.png)

## Today's money

Prices rise, so an amount ten years from now buys less than it does today. Turn on **Show in today's money** in any calculator and set the inflation you expect. Totals, balances and charts are converted, each amount on its own date.

For example, ₹10,000 with ₹100 added each month at 5% grows to ₹31,998.32 in 10 years. With prices also rising 5% a year, that buys what **₹19,644.19** buys now. Your next payment, EMI, loan schedules and reminders always show the amount you'll really pay.

![Savings in today's money: the future value, growth after inflation and the balance over time](screenshots/todays-money.png)

## Finding your way around

The **☰** button at the top left opens the menu. It has every calculator, your saved calculations, the guide, the currency and the theme.

- **On a computer,** the menu stands beside the page. Press ☰ to hide it and give the page the whole screen; your choice is remembered. On a wide screen the results use the extra room, with charts and tables side by side.
- **On a phone or tablet,** the menu slides over the page. Choose a page, or tap beside the menu to close it. The bar at the top always shows which page you are on.

## Saving your work

Everything works without an account. What happens to what you save depends on where you are:

| | Where it is saved | How long it is kept |
|---|---|---|
| **Guest on the website** | In that browser tab | Until the tab is closed. The page says so before you save. |
| **Guest in the Android or iPhone app,** or opened from the Home Screen | On that phone | Until the app is removed |
| **Signed in,** on the website or in either app | In your account, with a copy on the device | Until you delete it, on every device |

An account is free: an email and a password, confirmed by email. When you sign in, your guest saves move into it. You can open, change, rename and delete saved calculations at any time.

### Without a connection

You need a connection to create an account or sign in. After that, everything except typing your own question to [Ask AI](#ask-ai) works without one (in the installed apps, from version 1.0.1):

- **You stay signed in,** and can open, change, save, rename and delete what is in your account.
- **Changes are kept on your device,** marked *Waiting to sync*. They go to your account by themselves once you're back online and the calculator is open, even if you closed it in between.
- **Nothing is overwritten.** If the same calculation was changed on two devices, both versions are kept. The one that arrives last gets "(copy)" in its name.
- **Signing out removes the copy from the device.** If something hasn't reached your account yet, you are asked first.

| Saving as a guest | Your saved calculations |
|---|---|
| ![Guest save warning](screenshots/guest-save.png) | ![Saved calculations in an account](screenshots/saved.png) |

Each calculator also has a schedule, CSV export, print to PDF and a link you can share.

## Guide, tour and languages

- **Tour:** new users are shown around every feature, one step at a time. It can be skipped, and **Take the tour** in the menu starts it again.
- **Guide:** short help in **English, ગુજરાતી and हिन्दी**.
- **Currency:** 13 to choose from, or none. ₹ amounts use lakh and crore.
- **Light and dark:** it follows your device, or you choose with the button at the bottom of the menu.

![Guide in Gujarati](screenshots/guide-gujarati.png)

## On a phone

The website fits a phone's screen and can be installed from the browser. The Android and iPhone apps have the same calculators inside them and use the phone's own screens to save, share and print:

| Website on a phone | Android app: sharing the PDF | iPhone app: sharing the PDF |
|---|---|---|
| <img src="screenshots/mobile.png" width="250" alt="The dashboard on a phone, in the browser"> | <img src="screenshots/app-android-share.png" width="250" alt="The Android app sharing the Summary PDF with other apps"> | <img src="screenshots/app-iphone-share.png" width="250" alt="The iPhone app sharing the Summary PDF with other apps"> |

**Get the app** in the ☰ menu has the download and the steps for each phone, starting with your own. It has [its own link](https://harshalgala.github.io/interest-calculator/#apps) to send to others. The apps themselves don't show it.

How to get the apps is also in [INSTALL.md](INSTALL.md). How they work is in [APPS.md](APPS.md).

---

Estimates for guidance only, not financial advice or an exact quote. [Read the full note](../README.md#disclaimer).
