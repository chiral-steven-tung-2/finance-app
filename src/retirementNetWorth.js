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
const EPSILON = 1e-9
const sumOf = (items, key) => items.reduce((sum, item) => sum + (Number(item[key]) || 0), 0)

// Items with a null date (pre-tracking brokerage values, HYSA starting balance) count on every session.
export function getNetWorthEvents({ entries, hysa, espp, brokerage }) {
  const brokerageCash = Math.max(0, Number(brokerage.cash) || 0)
  const history = brokerage.history ?? []
  const cashChanges = history.filter(h => h.cash != null)
  const balances = [
    { date: null, amount: (Number(hysa.startingBalance) || 0) + brokerageCash - sumOf(cashChanges, 'cash') },
    ...cashChanges.map(h => ({ date: h.date, amount: h.cash })),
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

  // Today's brokerage values minus every logged change gives the untracked starting point.
  const shareChanges = history.filter(h => h.ticker)
  const brokerageTickers = new Set([...brokerage.holdings, ...shareChanges].map(h => h.ticker))
  const holdings = [
    ...[...brokerageTickers].flatMap(ticker => {
      const changes = shareChanges.filter(h => h.ticker === ticker)
      const current = sumOf(brokerage.holdings.filter(h => h.ticker === ticker), 'shares')
      return [
        { date: null, ticker, shares: current - sumOf(changes, 'shares') },
        ...changes.map(h => ({ date: h.date, ticker, shares: h.shares })),
      ]
    }),
    ...espp.purchases.map(p => ({ date: p.date, ticker: espp.ticker, shares: p.shares })),
  ].filter(h => h.ticker && Number.isFinite(h.shares) && Math.abs(h.shares) > EPSILON)

  return { balances, holdings }
}

export function localISODate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Brokerage holdings and cash at the end of `date`: today's values minus every change logged after it.
export function getBrokerageAsOf(brokerage, date) {
  const later = (brokerage.history ?? []).filter(h => h.date > date)
  const sharesByTicker = new Map(brokerage.holdings.map(h => [h.ticker, h.shares]))
  for (const h of later.filter(h => h.ticker)) {
    sharesByTicker.set(h.ticker, (sharesByTicker.get(h.ticker) ?? 0) - h.shares)
  }
  const holdings = [...sharesByTicker].flatMap(([ticker, shares]) => {
    const rounded = Math.round(shares * 1e6) / 1e6
    if (rounded <= EPSILON) return []
    const current = brokerage.holdings.find(h => h.ticker === ticker)
    return [{ id: current?.id ?? `past-${ticker}`, ticker, shares: rounded }]
  })
  const cash = Math.round(((Number(brokerage.cash) || 0) - sumOf(later.filter(h => h.cash != null), 'cash')) * 100) / 100
  return { holdings, cash: Math.max(0, cash) }
}

// Low from the session on or before `date`, so weekends and holidays use the prior trading day.
export function getLowOnOrBefore(lows = [], date) {
  let match = null
  for (const point of lows) {
    if (point.date <= date && Number.isFinite(point.low) && point.low > 0 && (!match || point.date > match.date)) match = point
  }
  return match
}

// Stores only diffs, merging same-day changes to the same ticker (or cash) and dropping ones that net to zero.
export function recordBrokerageChange(history = [], date, change) {
  const key = change.ticker ? 'shares' : 'cash'
  const delta = change.ticker ? change.shares : change.cash
  if (!Number.isFinite(delta) || Math.abs(delta) < EPSILON) return history
  const matches = h => h.date === date && (change.ticker ? h.ticker === change.ticker : h.cash != null)
  const existing = history.find(matches)
  const precision = key === 'cash' ? 100 : 1e6
  const total = Math.round(((existing?.[key] ?? 0) + delta) * precision) / precision
  const rest = history.filter(h => h !== existing)
  if (Math.abs(total) < EPSILON) return rest
  const entry = change.ticker ? { date, ticker: change.ticker, shares: total } : { date, cash: total }
  return [...rest, entry].sort((a, b) => a.date.localeCompare(b.date))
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
      if (shares <= EPSILON) continue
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
