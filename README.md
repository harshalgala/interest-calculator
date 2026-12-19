# Interest & Loan Calculator

A fast, free, installable web app for **compound interest**, **loans / mortgages** and **simple interest**. It is plain HTML, CSS and JavaScript with no build step and no server, so it runs on **GitHub Pages** as it is.

Inspired by the feature set of the Android app *Loan Calculator* by RK Apps (`com.rkayapps.compoundinterestcalculator`). This is an independent project and is not affiliated with RK Apps.

## Features

**Compound interest**
- Initial amount plus recurring deposits **or withdrawals** (negative amounts)
- Positive or negative interest rates (profit or loss)
- Compound or simple interest
- Compounding: daily, weekly, fortnightly, monthly, bi-monthly, quarterly, thrice-yearly, half-yearly, yearly or continuous
- Deposits at any of those frequencies, at the start or end of each period
- Recurring amounts that rise or fall every year by a % or a fixed amount
- Contributions limited to part of the term (e.g. deposit for 10 years, then let it grow)
- One-off lump-sum deposits and withdrawals at any point
- Future value, deposits, withdrawals, total interest and effective annual rate
- Stacked growth chart, plus yearly and monthly schedules

**Loan / mortgage**
- Solve for **repayment, loan amount, interest rate or term**
- Weekly, fortnightly or monthly repayments
- Extra repayments, showing interest saved and time saved
- Offset account
- Interest-only period / repayment holiday
- Multiple future rate changes (recalculate the repayment or keep it the same)
- Upfront, monthly and yearly costs (fees, insurance, tax, maintenance)
- Balance and interest chart, plus yearly and per-repayment amortization schedules

**Simple interest**: interest, maturity, per-year/month/day interest and a comparison with monthly compounding.

**Everywhere**
- Results update as you type
- Save calculations in the browser, and share them with a link that holds all the inputs
- CSV export and print / save-as-PDF report
- 14 currencies, light/dark theme, mobile-friendly layout
- Installable PWA that works offline
- No tracking, no ads, no network calls (Chart.js is bundled in `vendor/`)

## Host it on GitHub Pages

1. Create a new **public** repository on GitHub, e.g. `interest-calculator`.
2. Upload every file in this folder to the repository root, keeping the folders (`css/`, `js/`, `vendor/`, `icons/`, `tests/`). You can drag and drop them on the repo page under **Add file → Upload files**, or use git:
   ```bash
   cd interest-calculator
   git init
   git add .
   git commit -m "Interest & loan calculator"
   git branch -M main
   git remote add origin https://github.com/<your-username>/interest-calculator.git
   git push -u origin main
   ```
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, choose **Source: Deploy from a branch**, set the branch to **main** and the folder to **/ (root)**, then press **Save**.
5. After a minute or two, the site is live at `https://<your-username>.github.io/interest-calculator/`.

**Custom domain (optional):** in **Settings → Pages**, enter your domain and add the DNS record GitHub shows you.

**Updating:** after changing any file, bump `VERSION` in `sw.js` (e.g. `'v2'`) so installed copies pick up the update.

## Run locally

Open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tests

The calculation engine (`js/calc.js`) has no DOM dependencies. To check it against the standard formulas:

```bash
node tests/calc.test.js
```

## Project structure

```
index.html            App shell and all forms
css/styles.css        Styling (light/dark, print)
js/calc.js            Calculation engine (compound, loan, simple)
js/app.js             UI: inputs, charts, tables, save/share/export
vendor/chart.umd.js   Chart.js 4.4.6 (MIT), bundled for offline use
sw.js                 Service worker (offline support)
manifest.webmanifest  PWA manifest
icons/                App icons
tests/                Engine tests (Node)
```

## How the maths works

- **Compound interest** is simulated event by event. Interest accrues between events and is added to the balance at each compounding date, and always at maturity. Deposits made between compounding dates earn interest pro rata, as banks do.
- **Loans** use the standard amortization formula `PMT = L·i / (1 − (1+i)^−N)` with `i = rate / periods per year`. Offset balances reduce the balance that interest is charged on. The rate is solved numerically by bisection.

## Disclaimer

Results are estimates for guidance only and are not financial advice. Lenders may calculate interest differently (daily interest, rounding, fees).

## License

MIT. Chart.js is © Chart.js Contributors under the MIT license (`vendor/chart.js-LICENSE.md`).
