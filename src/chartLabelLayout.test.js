import assert from 'node:assert/strict'
import test from 'node:test'
import { selectValueLabelIndices, spreadValueLabels, VALUE_LABEL_HEIGHT } from './chartLabelLayout.js'

function assertSeparated(labels, top, bottom) {
  for (let index = 0; index < labels.length; index++) {
    assert.ok(labels[index].y >= top)
    assert.ok(labels[index].y <= bottom)
    if (index > 0) assert.ok(labels[index].y - labels[index - 1].y >= VALUE_LABEL_HEIGHT + 6)
  }
}

test('equal values stack separately at the top, middle and bottom of the plot', () => {
  for (const pointY of [10, 100, 190]) {
    const labels = Array.from({ length: 4 }, (_, index) => ({ id: index, pointY }))
    const result = spreadValueLabels(labels, 12, 188)
    assertSeparated(result, 12, 188)
    assert.deepEqual(result.map(label => label.id), [0, 1, 2, 3])
    assert.deepEqual(labels.map(label => label.pointY), [pointY, pointY, pointY, pointY])
  }
})

test('nearby, crossing and negative-value coordinates do not overlap', () => {
  const labels = [{ id: 'a', pointY: 165 }, { id: 'b', pointY: 55 }, { id: 'c', pointY: 54 }, { id: 'd', pointY: 170 }]
  const result = spreadValueLabels(labels, 12, 188)
  assertSeparated(result, 12, 188)
  assert.equal(result.length, labels.length)
  assert.deepEqual(labels.map(label => label.pointY), [165, 55, 54, 170])
})

test('dense charts label a readable subset, keeping first and last where space permits', () => {
  for (const width of [200, 375, 700, 1200]) {
    const indices = selectValueLabelIndices(120, width)
    assert.ok(indices.length <= Math.max(1, Math.floor(width / 180)))
    assert.equal(indices.at(-1), 119)
    if (indices.length > 1) assert.equal(indices[0], 0)
    assert.equal(new Set(indices).size, indices.length)
  }
  assert.deepEqual(selectValueLabelIndices(1, 700), [0])
  assert.deepEqual(selectValueLabelIndices(0, 700), [])
  assert.deepEqual(spreadValueLabels([], 12, 188), [])
})
