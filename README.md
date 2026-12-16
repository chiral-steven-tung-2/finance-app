# Finance App

This project helps organize and work with financial statement CSV files.

## Required Folder Structure

Create the following folders in the project root:

```text
statements/
├── chase-bank/
└── chase-freedom/
```

### Folder Purpose

- `statements/chase-bank/`  
  Upload your **bank account CSV files** here.

- `statements/chase-freedom/`  
  Upload your **Chase Freedom credit card CSV files** here.

## Run the Project

```bash
npm install
npm run dev
```

## Chart Views

Use the Bar, Line, and Area buttons above time-based charts to switch how the
same data is displayed. These controls are available for overview cash flow,
net worth projections, scenario comparisons, retirement contributions, merchant
cash flow, savings and investment growth, and stock price history. Each chart
keeps its original default view.

In Line view, use the Values switch to show compact, series-colored value badges.
Nearby and equal values stack separately, with connectors to their data points.
Dense charts label a responsive set of key points instead of stretching the
graph. Open All values below the chart for every exact dollar amount, including
cents, without hovering. This setting is independent for each chart and is
retained when switching chart types while the chart is mounted. Hover tooltips
remain available.

The overview also includes spending by category, with Donut, Pie, and Bar views
and a shared legend showing amounts and percentages. Overview analytics use all
accounts and respect transaction and category exclusions, independently of the
transaction list's account and search filters. Analytics are available even
when only one month has data.

### Overview Time Ranges

All time (the default), Last month, Last 3 months, and Last year filter overview
totals, insights, charts, and both transaction list views together. Last month
means the previous complete calendar month; Last 3 months means the three
complete months before the current month; Last year means January through
December of the previous calendar year. The exact dates are shown beside the
buttons. Other tabs and budget calculations continue using the full history.

Selected calendar periods include zero-activity months in the cash flow chart
and monthly spending average. All time keeps the existing six-most-recent
recorded-month average. Account and search filters still apply only to the
transaction list.

## Retirement Net Worth

The retirement tab includes ESPP share value and current-quarter payroll
withholding in net worth and its contribution projection. Withholding after the
last recorded purchase is counted; earlier withholding is excluded to avoid
counting it again alongside purchased shares. Pending withholding is included
even when the stock price is unavailable.

Daily Net Worth shows the estimated total net worth and its daily change over
the last 7 days, 2 weeks, 30 days, 3 months, 6 months or 1 year, using the
daily low for each ESPP and brokerage holding. The total change for the selected
range sums the daily changes shown, skipping sessions with missing prices.
HSA and 401k pay periods, HYSA transactions, ESPP
withholding and ESPP purchases count only from their recorded dates, so a
session's total excludes later contributions. Individual stocks may hit their
lows at different times. Sessions without complete prices are left as gaps.

The Brokerage tab logs each share and cash change as a dated diff
(`brokerage.history`), merging same-day changes and dropping ones that net to
zero. Past values are rebuilt from today's holdings minus later diffs, so
positions held before tracking started count on every session. Changes are
always logged on today's date; to backdate one, edit its date in Change History.
Picking a past date in "Show brokerage as of" shows a read-only snapshot of
holdings and cash for that day, priced at the low of that session (or the prior
trading day on weekends and holidays). Deleting a Change History entry also
undoes it in the current holdings or cash, so a mistyped edit is fully reverted.
