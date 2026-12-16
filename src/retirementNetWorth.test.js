import assert from 'node:assert/strict'
import test from 'node:test'
import { getDailyNetWorthChanges, getStockPositions } from './retirementNetWorth.js'

test('weights lows by current ESPP and brokerage shares, comparing against the prior trading session', () => {
  const positions = getStockPositions([
    { ticker: 'AAA', shares: 2 },
    { ticker: 'BBB', shares: 4 },
    { ticker: 'ZZZ', shares: 0 },
  ], 'AAA', 1.5)
  const histories = {
    AAA: [{ date: '2026-12-14', low: 12 }, { date: '2026-12-11', low: 10 }],
    BBB: [{ date: '2026-12-11', low: 20 }, { date: '2026-12-14', low: 18 }],
  }
  assert.deepEqual(getDailyNetWorthChanges(positions, histories, 1000), [
    { date: '2026-12-14', netWorth: 1114, change: -1 },
  ])
})

test('missing lows break the comparison instead of producing partial totals or multi-session changes', () => {
  const dates = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
  const positions = new Map([['AAA', 1], ['BBB', 2]])
  const histories = {
    AAA: dates.map((date, index) => ({ date, low: 10 + index })),
    BBB: [{ date: dates[0], low: 20 }, { date: dates[2], low: null },
      { date: dates[3], low: 23 }, { date: dates[4], low: 25 }],
  }
  assert.deepEqual(getDailyNetWorthChanges(positions, histories, 50), [
    { date: dates[1], netWorth: null, change: null },
    { date: dates[2], netWorth: null, change: null },
    { date: dates[3], netWorth: 109, change: null },
    { date: dates[4], netWorth: 114, change: 5 },
  ])
})

test('shows at most 30 daily changes and keeps the prior low for the first visible session', () => {
  const positions = new Map([['AAA', 2]])
  const histories = {
    AAA: Array.from({ length: 40 }, (_, index) => ({
      date: new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10),
      low: index + 1,
    })),
  }
  const changes = getDailyNetWorthChanges(positions, histories, 100)
  assert.equal(changes.length, 30)
  assert.deepEqual(changes[0], { date: '2026-01-11', netWorth: 122, change: 2 })
  assert.deepEqual(changes.at(-1), { date: '2026-02-09', netWorth: 180, change: 2 })
})
