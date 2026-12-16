export const DAILY_CHANGE_SESSIONS = 30

export function getStockPositions(holdings, esppTicker, esppShares) {
  const positions = new Map()
  for (const { ticker, shares } of [...holdings, { ticker: esppTicker, shares: esppShares }]) {
    if (ticker && Number.isFinite(shares) && shares > 0) {
      positions.set(ticker, (positions.get(ticker) ?? 0) + shares)
    }
  }
  return positions
}

export function getDailyNetWorthChanges(positions, histories, fixedBalance) {
  if (!positions.size) return []

  const byTicker = [...positions].map(([ticker, shares]) => ({
    shares,
    lows: new Map(histories[ticker].map(({ date, low }) => [date, low])),
  }))
  const dates = [...new Set(byTicker.flatMap(({ lows }) => [...lows.keys()]))].sort()
  let previous = null

  return dates.map(date => {
    let stockValue = 0
    for (const { shares, lows } of byTicker) {
      const low = lows.get(date)
      if (!Number.isFinite(low) || low <= 0) {
        stockValue = null
        break
      }
      stockValue += low * shares
    }
    const point = {
      date,
      netWorth: stockValue === null ? null : fixedBalance + stockValue,
      change: stockValue === null || previous === null ? null : stockValue - previous,
    }
    previous = stockValue
    return point
  }).slice(1).slice(-DAILY_CHANGE_SESSIONS)
}
