import assert from 'node:assert/strict'
import test from 'node:test'
import { getOverviewDateRange, isInOverviewDateRange } from './overviewDateRange.js'

function assertRange(period, today, start, end) {
  const range = getOverviewDateRange(period, today)
  assert.equal(range.start.getTime(), start.getTime())
  assert.equal(range.end.getTime(), end.getTime())
  return range
}

test('completed calendar periods exclude the current month or year', () => {
  const today = new Date(2026, 10, 9)
  assertRange('month', today, new Date(2026, 9, 1), new Date(2026, 10, 1))
  assertRange('quarter', today, new Date(2026, 7, 1), new Date(2026, 10, 1))
  assertRange('year', today, new Date(2025, 0, 1), new Date(2026, 0, 1))
  assert.equal(getOverviewDateRange('all', today), null)
})

test('month and three-month ranges cross year boundaries', () => {
  const today = new Date(2026, 0, 31)
  assertRange('month', today, new Date(2025, 11, 1), new Date(2026, 0, 1))
  assertRange('quarter', today, new Date(2025, 9, 1), new Date(2026, 0, 1))
})

test('leap years and inclusive start / exclusive end boundaries', () => {
  const range = assertRange('month', new Date(2024, 2, 31), new Date(2024, 1, 1), new Date(2024, 2, 1))
  for (const date of ['02/01/2024', '02/29/2024', '2024-02-01', '2024-02-29']) {
    assert.equal(isInOverviewDateRange(date, range), true, date)
  }
  for (const date of ['01/31/2024', '03/01/2024', '2024-01-31', '2024-03-01']) {
    assert.equal(isInOverviewDateRange(date, range), false, date)
  }
})

test('previous year includes its entire last day and excludes this year', () => {
  const range = getOverviewDateRange('year', new Date(2026, 10, 9))
  assert.equal(isInOverviewDateRange('01/01/2025', range), true)
  assert.equal(isInOverviewDateRange('12/31/2025', range), true)
  assert.equal(isInOverviewDateRange('01/01/2026', range), false)
  assert.equal(isInOverviewDateRange('12/31/2024', range), false)
})

test('all time preserves every transaction and invalid inputs surface errors', () => {
  assert.equal(isInOverviewDateRange('05/01/2026', null), true)
  assert.throws(() => getOverviewDateRange('invalid'), /Unknown overview period/)
  assert.throws(() => isInOverviewDateRange('02/30/2026', getOverviewDateRange('month')), /Invalid transaction date/)
})
