# Interest & Loan Calculator

[![Deploy](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml/badge.svg)](https://github.com/harshalgala/interest-calculator/actions/workflows/deploy.yml)
![Works offline](https://img.shields.io/badge/PWA-works%20offline-1f9e7a)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)

**Savings, loans and EMIs, worked out to the day.**

Add all your loans and see exactly what is due on the 1st of each month. Compare interest-only with EMI, and plan for prepayments and rate changes. Your calculations can be saved to a free account and opened on any device.

### ▶ [Open the calculator](https://harshalgala.github.io/interest-calculator/)

![My loans: two loans added up, with the payment due on 1 Jan](docs/screenshots/my-loans.png)

## Features

- **My loans:** one or many loans, with interest charged daily on exact calendar days and paid on the 1st. Each loan can be interest only or EMI, with prepayments and rate changes from any date.
- **Loan / EMI:** work out an EMI, or solve for the amount, rate or term. Covers extra repayments, offset savings, interest-only periods and fees.
- **Savings:** compound growth with regular deposits or withdrawals, yearly step-ups and lump sums.
- **Simple interest:** a quick P × R × T, compared with compounding.
- **Saved:** named calculations in your account that you can open, change and save again.
- **Guide:** short help in **English, ગુજરાતી and हिन्दी**.

Every tab has charts, schedules, CSV export, print to PDF and share-by-link. You can choose from 14 currencies (₹ uses lakh and crore). It has light and dark themes, works on phones and can be installed as an app.

## How a month is worked out

Interest is charged **every day** on what you owe, **counting the start date**. It is paid on the **1st** for the month before. A rate change applies **from its date**, so that month is split between the old and new rates.

Here is an example. A ₹8,00,000 home loan at 8.45% starts on 14 Nov, and its rate rises to 8.95% on 20 Dec. A ₹14,00,000 top-up at 8.55% starts on 11 Dec. Both are on EMIs for 149 months.

| Due | Home loan | Top-up loan | **Total** |
|---|---|---|---|
| 1 Dec | 17 days of interest | not started | **₹3,148.49** |
| 1 Jan | 19 days at 8.45% and 12 days at 8.95%, plus principal | 21 days of interest | **₹15,798.89** |
| 1 Feb | EMI | first EMI | **₹24,192.32** |

| Interest only or EMI, side by side | What you pay each month |
|---|---|
| ![Comparison of interest only and EMI](docs/screenshots/compare.png) | ![Interest and principal in each payment](docs/screenshots/charts.png) |

## Guest or signed in

Everything works without an account. A guest's saves are **temporary**: they disappear when the tab is closed, and the app says so clearly before saving. With a free account (email and password, confirmed by email), your saves are kept and available on any device. Any temporary saves move into the account when you sign in.

| Saving as a guest | Your saved calculations |
|---|---|
| ![Guest save warning](docs/screenshots/guest-save.png) | ![Saved calculations in an account](docs/screenshots/saved.png) |

| Guide in Gujarati | Day-by-day view | On a phone |
|---|---|---|
| ![Guide in Gujarati](docs/screenshots/guide-gujarati.png) | ![Daily interest with the rate change](docs/screenshots/daily-view.png) | ![My loans on a phone](docs/screenshots/mobile.png) |

## For developers

Plain HTML, CSS and JavaScript, with no build step. The architecture, the maths, running it locally and setting up accounts are covered in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Disclaimer

Estimates for guidance only, not financial advice. Banks may round or count days differently, so check figures with your lender.

## License

MIT. Chart.js and supabase-js are bundled under their MIT licenses (see `vendor/`). Inspired by the feature set of the Android app *Loan Calculator* by RK Apps. This is an independent project, not affiliated with RK Apps.
