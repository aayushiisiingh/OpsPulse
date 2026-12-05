import { describe, expect, it } from 'vitest'
import { cleanDataset, loadDataset, type Observation } from '../server/dataset'

const base: Observation = {
  date: '2026-10-01', service: 'Example', region: 'test', requests: 100,
  errors: 1, p95_ms: null, cost_usd: 2,
}

describe('dataset cleaning', () => {
  it('deduplicates exact and equivalent normalized rows while preserving null latency', () => {
    const source = [base, { ...base }, { ...base, service: ' example ' }]
    const dataset = cleanDataset(source)
    expect(dataset.quality.duplicatesRemoved).toBe(2)
    expect(dataset.rows).toEqual([{ ...base, service: 'example' }])
    expect(source[0].service).toBe('Example')
    expect(dataset.quality.issues).toContainEqual(expect.objectContaining({ kind: 'missing-latency' }))
  })

  it('quarantines conflicting metrics without choosing an arbitrary winner', () => {
    const dataset = cleanDataset([base, { ...base, service: 'example', errors: 2 }])
    expect(dataset.rows).toHaveLength(0)
    expect(dataset.quality).toMatchObject({ quarantinedRecords: 2, expectedServiceDays: 1 })
    expect(dataset.quality.issues).toContainEqual(expect.objectContaining({ kind: 'missing-day' }))
  })

  it('keeps the approved audit counts and preserves metric-level exceptions', () => {
    const dataset = loadDataset()
    expect(dataset.metadata.services).toHaveLength(8)
    expect(dataset.quality).toMatchObject({
      rawRecords: 241, duplicatesRemoved: 1, quarantinedRecords: 1,
      acceptedServiceDays: 239, expectedServiceDays: 240,
    })
    expect(dataset.rows).toHaveLength(239)
    expect(dataset.rows.filter(row => row.p95_ms === null)).toHaveLength(2)
    expect(dataset.rows.find(row => row.cost_usd < 0)).toMatchObject({
      service: 'search', date: '2026-10-09', cost_usd: -130.28,
    })
    expect(dataset.rows.filter(row => row.date === '2026-10-19' && row.service === 'payments-api'))
      .toHaveLength(1)
    expect(dataset.quality.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'quarantine', date: '2026-10-19', service: 'Payments-API' }),
      expect.objectContaining({ kind: 'missing-day', date: '2026-10-19', service: 'web-gateway' }),
    ]))
  })
})
