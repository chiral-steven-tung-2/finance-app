import assert from 'node:assert/strict'
import test from 'node:test'
import { NET_WORTH_RANGES, getBrokerageAsOf, getDailyNetWorth, getLowOnOrBefore, getNetWorthEvents, getNetWorthRange, getRangeStart, recordBrokerageChange } from './retirementNetWorth.js'

const days = ['2026-11-02', '2026-11-03', '2026-11-16', '2026-12-01', '2026-12-15']
const flatLows = low => days.map(date => ({ date, low }))
const empty = {
  entries: [], hysa: { startingBalance: 0, transactions: [] },
  espp: { ticker: 'ESP', contributions: [], purchases: [] },
  brokerage: { holdings: [{ ticker: 'BRK', shares: 1 }], cash: 0 },
}

test('HSA, 401k and HYSA activity counts only on and after its date', () => {
  const events = getNetWorthEvents({
    ...empty,
    entries: [
      { date: '2026-11-15', hsaEmp: 100, hsaMatch: 10, k401Emp: 200, k401Match: 20 },
      { date: '2026-11-30', hsaEmp: 100, hsaMatch: 10, k401Emp: 200, k401Match: 20 },
      { date: '2026-12-15', hsaEmp: 100, hsaMatch: 10, k401Emp: 200, k401Match: 20 },
    ],
    hysa: { startingBalance: 1000, transactions: [
      { date: '2026-11-03', type: 'contribution', amount: 50 },
      { date: '2026-12-01', type: 'withdrawal', amount: 30 },
    ] },
    brokerage: { holdings: [{ ticker: 'BRK', shares: 2 }], cash: 5 },
  })
  assert.deepEqual(getDailyNetWorth(events, { BRK: flatLows(10) }).map(p => [p.date, p.netWorth, p.change]), [
    ['2026-11-02', 1025, null],
    ['2026-11-03', 1075, 50],
    ['2026-11-16', 1405, 330],
    ['2026-12-01', 1705, 300],
    ['2026-12-15', 2035, 330],
  ])
})

test('ESPP withholding counts until a purchase converts it into shares', () => {
  const events = getNetWorthEvents({
    ...empty,
    espp: {
      ticker: 'ESP',
      contributions: [{ date: '2026-11-03', amount: 300 }, { date: '2026-11-16', amount: 300 }, { date: '2026-12-15', amount: 100 }],
      purchases: [{ date: '2026-12-01', shares: 6 }],
    },
  })
  assert.deepEqual(getDailyNetWorth(events, { BRK: flatLows(10), ESP: flatLows(100) }).map(p => p.netWorth), [
    10, 310, 610, 610, 710,
  ])
})

test('missing lows only matter for holdings owned that day and leave gaps', () => {
  const events = getNetWorthEvents({
    ...empty,
    espp: { ticker: 'ESP', contributions: [], purchases: [{ date: '2026-12-01', shares: 1 }] },
  })
  const histories = {
    BRK: [...flatLows(10).slice(0, 3), { date: days[3], low: null }, { date: days[4], low: 10 }],
    ESP: days.map(date => ({ date, low: date < '2026-12-01' ? null : 50 })),
  }
  assert.deepEqual(getDailyNetWorth(events, histories).map(p => [p.netWorth, p.change]), [
    [10, null], [10, 0], [10, 0], [null, null], [60, null],
  ])
})

test('brokerage changes are logged as merged diffs and only count from their dates', () => {
  let history = []
  history = recordBrokerageChange(history, '2026-11-16', { ticker: 'NEW', shares: 3 })
  history = recordBrokerageChange(history, '2026-11-16', { ticker: 'NEW', shares: 1.5 })
  history = recordBrokerageChange(history, '2026-12-01', { ticker: 'BRK', shares: -1 })
  history = recordBrokerageChange(history, '2026-12-01', { cash: 40 })
  history = recordBrokerageChange(history, '2026-12-01', { cash: -15 })
  history = recordBrokerageChange(history, '2026-12-15', { ticker: 'TMP', shares: 2 })
  history = recordBrokerageChange(history, '2026-12-15', { ticker: 'TMP', shares: -2 })
  assert.deepEqual(history, [
    { date: '2026-11-16', ticker: 'NEW', shares: 4.5 },
    { date: '2026-12-01', ticker: 'BRK', shares: -1 },
    { date: '2026-12-01', cash: 25 },
  ])

  const events = getNetWorthEvents({
    ...empty,
    brokerage: { holdings: [{ ticker: 'BRK', shares: 1 }, { ticker: 'NEW', shares: 4.5 }], cash: 125, history },
  })
  assert.deepEqual(getDailyNetWorth(events, { BRK: flatLows(10), NEW: flatLows(2) }).map(p => p.netWorth), [
    120, 120, 129, 144, 144,
  ])
})

test('brokerage snapshots subtract later changes and price at the prior trading day low', () => {
  const brokerage = {
    holdings: [{ id: 'a', ticker: 'AAA', shares: 5 }],
    cash: 80,
    history: [
      { date: '2026-12-01', ticker: 'AAA', shares: 2 },
      { date: '2026-12-01', ticker: 'GONE', shares: -3 },
      { date: '2026-12-10', cash: 30 },
    ],
  }
  assert.deepEqual(getBrokerageAsOf(brokerage, '2026-11-30'), {
    holdings: [{ id: 'a', ticker: 'AAA', shares: 3 }, { id: 'past-GONE', ticker: 'GONE', shares: 3 }], cash: 50,
  })
  assert.deepEqual(getBrokerageAsOf(brokerage, '2026-12-10'), { holdings: [{ id: 'a', ticker: 'AAA', shares: 5 }], cash: 80 })
  const lows = [{ date: '2026-12-11', low: 9 }, { date: '2026-12-14', low: null }, { date: '2026-12-15', low: 11 }]
  assert.deepEqual(getLowOnOrBefore(lows, '2026-12-14'), { date: '2026-12-11', low: 9 })
  assert.equal(getLowOnOrBefore(lows, '2026-12-10'), null)
})

test('ranges use calendar windows and total the daily changes shown, skipping gaps', () => {
  const points = [
    { date: '2025-12-15', netWorth: 100, change: null },
    { date: '2025-12-16', netWorth: 110, change: 10 },
    { date: '2026-06-16', netWorth: 150, change: 40 },
    { date: '2026-12-07', netWorth: 170, change: 20 },
    { date: '2026-12-08', netWorth: null, change: null },
    { date: '2026-12-09', netWorth: 175, change: null },
    { date: '2026-12-15', netWorth: 165, change: -10 },
  ]
  const totals = Object.fromEntries(NET_WORTH_RANGES.map(range => {
    const { points: visible, total, hasGaps } = getNetWorthRange(points, range, '2026-12-15')
    return [range.key, [visible.length, total, hasGaps]]
  }))
  assert.deepEqual(totals, {
    '7d': [2, -10, true], '2w': [4, 10, true], '30d': [4, 10, true],
    '3m': [4, 10, true], '6m': [5, 50, true], '1y': [6, 60, true],
  })
  assert.equal(getRangeStart({ months: 3 }, '2026-05-31'), '2026-02-28')
})
