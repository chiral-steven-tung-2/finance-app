export const NET_WORTH_RANGES = [
  { key: '7d', label: '7D', name: '7 days', days: 7 },
  { key: '2w', label: '2W', name: '2 weeks', days: 14 },
  { key: '30d', label: '30D', name: '30 days', days: 30 },
  { key: '3m', label: '3M', name: '3 months', months: 3 },
  { key: '6m', label: '6M', name: '6 months', months: 6 },
  { key: '1y', label: '1Y', name: '1 year', months: 12 },
]
// One year plus a buffer so the first session in the 1Y range has a prior session to compare against.
export const HISTORY_DAYS = 380

export function getRangeStart({ days = 0, months = 0 }, today) {
  const [y, m, d] = today.split('-').map(Number)
  const monthIndex = m - 1 - months
  const lastDay = new Date(Date.UTC(y, monthIndex + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, monthIndex, Math.min(d, lastDay) - days)).toISOString().slice(0, 10)
}

// Sessions after the range start; the total sums the daily changes shown, skipping gaps.
export function getNetWorthRange(points, range, today) {
  const start = getRangeStart(range, today)
  const visible = points.filter(p => p.date > start)
  const changes = visible.filter(p => p.change !== null)
  return {
    points: visible,
    total: changes.length ? changes.reduce((sum, p) => sum + p.change, 0) : null,
    hasGaps: changes.length < visible.length,
  }
}

const isActive = (date, session) => date == null || date <= session

// Items with a null date (brokerage holdings/cash, HYSA starting balance) count on every session.
export function getNetWorthEvents({ entries, hysa, espp, brokerage }) {
  const balances = [
    { date: null, amount: (Number(hysa.startingBalance) || 0) + Math.max(0, Number(brokerage.cash) || 0) },
    ...entries.map(e => ({ date: e.date, amount: (e.hsaEmp || 0) + (e.hsaMatch || 0) + (e.k401Emp || 0) + (e.k401Match || 0) })),
    ...hysa.transactions.map(t => ({ date: t.date, amount: t.type === 'contribution' ? t.amount : -t.amount })),
    ...espp.contributions.map(c => ({ date: c.date, amount: c.amount })),
  ]
  // Withholding becomes shares at each purchase, matching the headline total.
  let previousPurchase = ''
  for (const purchase of [...espp.purchases].sort((a, b) => a.date.localeCompare(b.date))) {
    const withheld = espp.contributions
      .filter(c => c.date > previousPurchase && c.date <= purchase.date)
      .reduce((sum, c) => sum + c.amount, 0)
    if (withheld) balances.push({ date: purchase.date, amount: -withheld })
    previousPurchase = purchase.date
  }

  const holdings = [
    ...brokerage.holdings.map(h => ({ date: null, ticker: h.ticker, shares: h.shares })),
    ...espp.purchases.map(p => ({ date: p.date, ticker: espp.ticker, shares: p.shares })),
  ].filter(h => h.ticker && Number.isFinite(h.shares) && h.shares > 0)

  return { balances, holdings }
}

export function getDailyNetWorth({ balances, holdings }, histories) {
  const tickers = [...new Set(holdings.map(h => h.ticker))]
  if (!tickers.length) return []

  const lowsByTicker = new Map(tickers.map(ticker => [
    ticker, new Map((histories[ticker] ?? []).map(({ date, low }) => [date, low])),
  ]))
  const dates = [...new Set([...lowsByTicker.values()].flatMap(lows => [...lows.keys()]))].sort()
  let previous = null

  return dates.map(date => {
    let netWorth = balances.reduce((sum, b) => isActive(b.date, date) ? sum + b.amount : sum, 0)
    for (const ticker of tickers) {
      const shares = holdings.reduce((sum, h) => h.ticker === ticker && isActive(h.date, date) ? sum + h.shares : sum, 0)
      if (shares <= 0) continue
      const low = lowsByTicker.get(ticker).get(date)
      if (!Number.isFinite(low) || low <= 0) {
        netWorth = null
        break
      }
      netWorth += low * shares
    }
    const point = {
      date,
      netWorth,
      change: netWorth === null || previous === null ? null : netWorth - previous,
    }
    previous = netWorth
    return point
  })
}
