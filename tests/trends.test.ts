import { expect, it } from 'vitest'
import { buildDashboard } from '../server/dashboard'
import { loadDataset } from '../server/dataset'
import { isIsolatedObservation } from '../src/components/Trends'

it('marks a single-day or isolated valid value without marking a missing observation', () => {
  const { trend } = buildDashboard(loadDataset(), {
    service: 'media-resize', from: '2026-10-05', to: '2026-10-07',
  })
  const metric = 'averageDailyP95Ms'
  expect(trend[0][metric]).toBeNull()
  expect(trend[1][metric]).toBe(436)
  expect(isIsolatedObservation(trend.slice(0, 2), metric, 0)).toBe(false)
  expect(isIsolatedObservation(trend.slice(0, 2), metric, 1)).toBe(true)
  expect(isIsolatedObservation(trend.slice(1, 2), metric, 0)).toBe(true)
  expect(isIsolatedObservation(trend, metric, 1)).toBe(false)
})
