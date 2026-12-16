export const VALUE_LABEL_HEIGHT = 22
const LABEL_GAP = 6

export function selectValueLabelIndices(length, width) {
  if (length === 0) return []
  const count = Math.min(length, Math.max(1, Math.floor(width / 180)))
  if (count === 1) return [length - 1]
  return Array.from({ length: count }, (_, index) => Math.round(index * (length - 1) / (count - 1)))
}

export function spreadValueLabels(labels, top, bottom) {
  const sorted = [...labels].sort((a, b) => a.pointY - b.pointY)
  const spacing = VALUE_LABEL_HEIGHT + LABEL_GAP
  for (let index = 0; index < sorted.length; index++) {
    const previous = sorted[index - 1]
    sorted[index] = {
      ...sorted[index],
      y: Math.max(top, sorted[index].pointY - 18, previous ? previous.y + spacing : top),
    }
  }
  for (let index = sorted.length - 1; index >= 0; index--) {
    sorted[index].y = Math.min(sorted[index].y, index === sorted.length - 1 ? bottom : sorted[index + 1].y - spacing)
  }
  return sorted
}
