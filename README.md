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

The overview also includes spending by category, with Donut, Pie, and Bar views
and a shared legend showing amounts and percentages. Overview analytics use all
accounts and respect transaction and category exclusions, independently of the
transaction list's account and search filters. Analytics are available even
when only one month has data.

## Retirement Net Worth

The retirement tab includes ESPP share value and current-quarter payroll
withholding in net worth and its contribution projection. Withholding after the
last recorded purchase is counted; earlier withholding is excluded to avoid
counting it again alongside purchased shares. Pending withholding is included
even when the stock price is unavailable.
