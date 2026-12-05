import { describe, expect, it } from 'vitest'
import { buildDashboard } from '../server/dashboard'
import { loadDataset, type Observation } from '../server/dataset'
import { kpisFor } from '../server/metrics'

const row: Observation = {
  date: '2026-10-01', service: 'example', region: 'test',
  requests: 10, errors: 5, p95_ms: null, cost_usd: -2,
}

describe('dashboard metrics', () => {
  it('weights rates by request volume and retains the traffic on a negative-cost row', () => {
    const result = kpisFor([row, { ...row, requests: 990, errors: 5, cost_usd: 1.01 }])
    expect(result).toEqual({
      totalRequests: 1000, totalErrors: 10, weightedErrorRate: 0.01,
      totalValidCostUsd: 1.01, excludedCostCount: 1,
    })
  })

  it('distinguishes zero cost from unavailable cost and rate', () => {
    expect(kpisFor([])).toMatchObject({ weightedErrorRate: null, totalValidCostUsd: null, totalRequests: 0 })
    expect(kpisFor([row]).totalValidCostUsd).toBeNull()
    expect(kpisFor([{ ...row, cost_usd: 0 }]).totalValidCostUsd).toBe(0)
  })

  it('includes date boundaries, scopes the table, and preserves null latency in a trend', () => {
    const result = buildDashboard(loadDataset(), { service: 'media-resize', from: '2026-10-05', to: '2026-10-06' })
    expect(result.coverage).toEqual({ observed: 2, expected: 2 })
    expect(result.services.map(service => service.service)).toEqual(['media-resize'])
    expect(result.trend.map(day => day.date)).toEqual(['2026-10-05', '2026-10-06'])
    expect(result.trend[0].averageDailyP95Ms).toBeNull()
    expect(result.trend[1].averageDailyP95Ms).toBeGreaterThan(0)
    expect(result.services[0].averageDailyP95Ms).toBe(result.trend[1].averageDailyP95Ms)
  })

  it('reports missing service-days without fabricating rates or latency', () => {
    const result = buildDashboard(loadDataset(), { service: 'web-gateway', from: '2026-10-19', to: '2026-10-19' })
    expect(result.coverage).toEqual({ observed: 0, expected: 1 })
    expect(result.trend[0]).toMatchObject({ weightedErrorRate: null, averageDailyP95Ms: null })
  })
})
