import { describe, expect, it } from 'vitest'
import { buildBriefing } from '../server/alerts'
import { buildDashboard } from '../server/dashboard'
import { loadDataset, type Observation } from '../server/dataset'
import { shiftDate } from '../server/dates'

const end = '2026-10-14'

function observations(service: string, earlier: Partial<Observation>, recent: Partial<Observation>) {
  return Array.from({ length: 14 }, (_, index): Observation => ({
    date: shiftDate(end, index - 13), service, region: 'test',
    requests: 1000, errors: 10, p95_ms: 250, cost_usd: 1,
    ...(index < 7 ? earlier : recent),
  }))
}

describe('degradation detection', () => {
  it('combines multiple triggers and ranks them above single signals', () => {
    const two = observations('two', {}, { p95_ms: 375, errors: 20 })
    const one = observations('one', {}, { errors: 22 })
    const stable = observations('stable', {}, { p95_ms: 320, errors: 14 })
    const result = buildBriefing([...two, ...one, ...stable], ['one', 'two', 'stable'], end)
    expect(result.current).toEqual({ from: '2026-10-08', to: '2026-10-14' })
    expect(result.baseline).toEqual({ from: '2026-10-01', to: '2026-10-07' })
    expect(result.alerts.map(({ service, priority, signals }) => [service, priority, signals.length]))
      .toEqual([['two', 'high', 2], ['one', 'medium', 1]])
  })

  it('requires both thresholds for nonzero baselines', () => {
    const highRate = observations('absolute-only', { errors: 100 }, { errors: 110 })
    const lowRate = observations('relative-only', { errors: 1 }, { errors: 3 })
    const latency = observations('latency-absolute-only', { p95_ms: 1000 }, { p95_ms: 1125 })
    expect(buildBriefing([...highRate, ...lowRate, ...latency],
      ['absolute-only', 'relative-only', 'latency-absolute-only'], end).alerts).toEqual([])
  })

  it('alerts at exactly 0.50 percentage points and 50 percent relative increase', () => {
    const rows = observations('sample', { errors: 10 }, { errors: 15 })
    const result = buildBriefing(rows, ['sample'], end)
    expect(result.alerts[0]?.signals).toEqual([expect.objectContaining({
      metric: 'errorRate', baseline: 0.01, current: 0.015,
    })])
  })

  it('uses the absolute threshold for a zero baseline and reports missing latency history', () => {
    const rows = observations('sample', { errors: 0, p95_ms: null }, { errors: 5 })
    const result = buildBriefing(rows, ['sample'], end)
    expect(result.unavailable).toEqual([{ service: 'sample', metrics: ['latency'] }])
    expect(result.alerts[0].signals).toEqual([expect.objectContaining({
      metric: 'errorRate', baseline: 0, current: 0.005, relativeIncrease: null,
    })])
  })

  it('requires five observed days per metric in each window', () => {
    const rows = observations('sample', {}, { errors: 100, p95_ms: 1000 }).slice(3)
    const result = buildBriefing(rows, ['sample'], end)
    expect(result.checkedServices).toBe(0)
    expect(result.alerts).toEqual([])
  })

  it('weights each alert window by traffic rather than averaging daily rates', () => {
    const rows = observations('sample', { errors: 10 }, { errors: 10 })
    // A single busy day drives the recent error rate above both thresholds.
    Object.assign(rows[13], { requests: 7000, errors: 175 })
    const result = buildBriefing(rows, ['sample'], end)
    expect(result.alerts[0]?.signals).toEqual([expect.objectContaining({
      metric: 'errorRate', baseline: 70 / 7000, current: 235 / 13000,
    })])
  })

  it('finds the actual deterioration with both signals regardless of the reporting start', () => {
    const dataset = loadDataset()
    const to = '2026-10-30'
    const full = buildDashboard(dataset, { from: '2026-10-01', to })
    const short = buildDashboard(dataset, { from: '2026-10-28', to })
    expect(full.briefing).toEqual(short.briefing)
    expect(full.briefing.alerts.map(({ service, priority }) => ({ service, priority })))
      .toEqual([{ service: 'search', priority: 'high' }])
    expect(full.briefing.alerts[0].signals.map(signal => signal.metric)).toEqual(['errorRate', 'latency'])
  })
})
