export function getOverviewDateRange(period, today = new Date()) {
  const year = today.getFullYear()
  const month = today.getMonth()
  switch (period) {
    case 'all': return null
    case 'month': return { start: new Date(year, month - 1, 1), end: new Date(year, month, 1) }
    case 'quarter': return { start: new Date(year, month - 3, 1), end: new Date(year, month, 1) }
    case 'year': return { start: new Date(year - 1, 0, 1), end: new Date(year, 0, 1) }
    default: throw new Error(`Unknown overview period: ${period}`)
  }
}

export function isInOverviewDateRange(date, range) {
  if (!range) return true
  const [month, day, year] = date.includes('/')
    ? date.split('/').map(Number)
    : [Number(date.slice(5, 7)), Number(date.slice(8, 10)), Number(date.slice(0, 4))]
  const parsed = new Date(year, month - 1, day)
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    throw new Error(`Invalid transaction date: ${date}`)
  }
  return parsed >= range.start && parsed < range.end
}
