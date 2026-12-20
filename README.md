# Interest & Loan Calculator

A fast, free, installable web app for **compound interest**, **loans / mortgages**, **simple interest** and **daily-interest multi-loan schedules**. It is plain HTML, CSS and JavaScript with no build step and no server, so it runs on **GitHub Pages** as it is.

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

**Daily interest · multiple loans**
- Add any number of loans, each with its own amount, rate, term in months and start date
- Interest is charged daily on the balance, counting the start date, and paid on the **1st of every month** for the month before (28, 29, 30 or 31 days)
- A loan starting mid-month pays a broken-period interest first (start 14 Nov → 17 days paid on 1 Dec, then 31 days of December on 1 Jan)
- Per loan: **interest only** (principal repaid at the end) or **principal + interest** (EMI), with both shown side by side
- Lump-sum prepayments on any date; for EMI loans, keep the EMI and finish sooner, or keep the end date and lower the EMI
- Rate changes from any date: days before it use the old rate, days from it the new one (e.g. 19 days at 8.45% + 12 days at 8.95% for a change on 20 Dec); for EMI loans, recalculate the EMI (same end date) or keep it (end date moves)
- Loans are summed on each 1st, e.g. 1 Jan = 31 days of a November loan + 21 days of one started 11 Dec
- Monthly, yearly and **day-by-day** schedules; charts of each month's interest/principal, the principal still owed per loan, and interest only vs principal + interest
- Day count: Actual/365, Actual/Actual or Actual/360

**Simple interest**: interest, maturity, per-year/month/day interest and a comparison with monthly compounding.

**Everywhere**
- Results update as you type
- **Optional accounts**: sign in with email + password (email confirmed) to save named calculations to your account, then open, change and re-save them on any device
- Save calculations in the browser, and share them with a link that holds all the inputs
- CSV export and print / save-as-PDF report
- 14 currencies, light/dark theme, mobile-friendly layout
- Installable PWA that works offline
- No tracking, no ads. Without accounts set up there are no network calls at all (Chart.js and supabase-js are bundled in `vendor/`)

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

## Accounts & cloud saving (optional)

Accounts use [Supabase](https://supabase.com) (open source: Postgres + Auth). The site stays static; the browser talks to Supabase directly, and Postgres row-level security makes sure each user can only read and change their own calculations. Until you fill in `js/config.js`, the app runs without accounts and saves in the browser only.

1. **Create a project** at [supabase.com](https://supabase.com) (the free tier is enough), or [self-host Supabase](https://supabase.com/docs/guides/self-hosting).
2. **Create the table**: open **SQL Editor → New query**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and press **Run**.
3. **Email sign-in**: in **Authentication → Sign In / Providers → Email**, keep **Email** enabled and **Confirm email** on, and set the minimum password length to **8**.
4. **Links in emails**: in **Authentication → URL Configuration**, set **Site URL** to your site, e.g. `https://<your-username>.github.io/interest-calculator/`, and add it under **Redirect URLs** (add `http://localhost:8000/**` too for local testing).
5. **Sending email**: Supabase's built-in mailer is for testing only. It sends a handful of emails per hour, and only to your project team's addresses. For real users, set up your own SMTP provider (e.g. Resend, Brevo, Amazon SES, Postmark) in **Authentication → Emails → SMTP Settings**.
6. **Connect the site**: from **Project Settings → API Keys**, copy the **Project URL** and the **anon / publishable** key into `js/config.js`, then commit and push. Never use the `service_role` / secret key here.

What users get: a **Sign in** button (top right) to create an account (email + password, confirmed by an emailed link), sign in, reset a forgotten password, change it, and sign out. **Save** asks for a name and saves to the account. Opening a saved calculation from **Saved** shows an “Editing …” bar: **Save changes** updates it, **Save as new** keeps a copy, and **Rename**/**Delete** are in the list. Calculations saved in the browser before signing in can be moved into the account.

## Run locally

Open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Tests

The calculation engine (`js/calc.js`) has no DOM dependencies. To check it against the standard formulas:

```bash
node --test tests/
```

## Project structure

```
index.html            App shell and all forms
css/styles.css        Styling (light/dark, print)
js/calc.js            Calculation engine (compound, loan, simple, daily multi-loan)
js/app.js             UI: inputs, charts, tables, save/share/export, accounts
js/cloud.js           Accounts & saved calculations (Supabase)
js/config.js          Supabase URL + anon key (blank = no accounts)
supabase/schema.sql   Database table + row-level security policies
vendor/supabase.js    supabase-js 2.120.1 (MIT), bundled
vendor/chart.umd.js   Chart.js 4.4.6 (MIT), bundled for offline use
sw.js                 Service worker (offline support)
manifest.webmanifest  PWA manifest
icons/                App icons
tests/                Engine tests (Node)
```

## How the maths works

- **Compound interest** is simulated event by event. Interest accrues between events and is added to the balance at each compounding date, and always at maturity. Deposits made between compounding dates earn interest pro rata, as banks do.
- **Daily multi-loan**: each day's interest is balance × rate ÷ 365 (or 366 / 360). The EMI is the standard formula at rate ÷ 12 over the number of months entered, starting on the 1st after any broken period; each month's interest uses the actual days and the last instalment clears the rest.
- **Loans** use the standard amortization formula `PMT = L·i / (1 − (1+i)^−N)` with `i = rate / periods per year`. Offset balances reduce the balance that interest is charged on. The rate is solved numerically by bisection.

## Disclaimer

Results are estimates for guidance only and are not financial advice. Lenders may calculate interest differently (daily interest, rounding, fees).

## License

MIT. Chart.js is © Chart.js Contributors under the MIT license (`vendor/chart.js-LICENSE.md`).
