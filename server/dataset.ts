import { readFileSync } from 'node:fs'
import type { DataQuality, Metadata, QualityIssue } from '../shared/contracts'
import { datesBetween, isDate } from './dates'

export interface Observation {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95_ms: number | null
  cost_usd: number
}

export interface Dataset {
  rows: Observation[]
  metadata: Metadata
  quality: DataQuality
}

function validate(value: unknown, index: number): Observation {
  const row = value as Partial<Observation> | null
  if (!row || !isDate(row.date) || typeof row.service !== 'string' || !row.service.trim() ||
    typeof row.region !== 'string' || !row.region.trim() ||
    typeof row.requests !== 'number' || !Number.isSafeInteger(row.requests) || row.requests < 0 ||
    typeof row.errors !== 'number' || !Number.isSafeInteger(row.errors) ||
    row.errors < 0 || row.errors > row.requests ||
    (row.p95_ms !== null && (typeof row.p95_ms !== 'number' || !Number.isFinite(row.p95_ms) || row.p95_ms < 0)) ||
    typeof row.cost_usd !== 'number' || !Number.isFinite(row.cost_usd)) {
    throw new Error(`Invalid service observation at record ${index + 1}`)
  }
  return row as Observation
}

function fingerprint(row: Observation): string {
  return JSON.stringify([
    row.date, row.service, row.region, row.requests, row.errors, row.p95_ms, row.cost_usd,
  ])
}

export function cleanDataset(input: unknown): Dataset {
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error('Expected a nonempty array of service observations')
  }

  const source = input.map(validate)
  const dates = source.map(({ date }) => date).sort()
  const issues: QualityIssue[] = []
  const exactRows = new Set<string>()
  const candidates = new Map<string, Observation[]>()
  const serviceNames = new Set<string>()
  let duplicatesRemoved = 0
  let quarantinedRecords = 0

  for (const row of source) {
    const rawKey = fingerprint(row)
    if (exactRows.has(rawKey)) {
      duplicatesRemoved++
      issues.push({ kind: 'duplicate', date: row.date, service: row.service, detail: 'Exact duplicate removed.' })
      continue
    }
    exactRows.add(rawKey)

    // This source-specific exception concerns one disputed identity.
    if (row.date === '2026-10-19' && row.service === 'Payments-API' && row.region === 'ap-south-1') {
      quarantinedRecords++
      issues.push({
        kind: 'quarantine', date: row.date, service: row.service,
        detail: 'Conflicts with the lowercase payments-api observation on the same day and region. The intended service is unverified, so the original row was excluded from all metrics.',
      })
      continue
    }

    const service = row.service.trim().toLowerCase()
    serviceNames.add(service)
    const key = JSON.stringify([row.date, service, row.region])
    const group = candidates.get(key) ?? []
    group.push({ ...row, service })
    candidates.set(key, group)
  }

  const rows: Observation[] = []
  for (const group of candidates.values()) {
    const row = group[0]
    const distinct = new Set(group.map(fingerprint))
    if (distinct.size > 1) {
      quarantinedRecords += group.length
      issues.push({
        kind: 'quarantine', date: row.date, service: row.service,
        detail: `${group.length} observations for ${row.region} conflict after normalization. All were excluded.`,
      })
      continue
    }
    if (group.length > 1) {
      duplicatesRemoved += group.length - 1
      issues.push({
        kind: 'duplicate', date: row.date, service: row.service,
        detail: `${group.length - 1} equivalent observation(s) removed after name normalization.`,
      })
    }
    rows.push(row)
    if (row.p95_ms === null) {
      issues.push({ kind: 'missing-latency', date: row.date, service: row.service, detail: 'Reported p95 is null.' })
    }
    if (row.cost_usd < 0) {
      issues.push({
        kind: 'negative-cost', date: row.date, service: row.service,
        detail: `USD ${row.cost_usd.toFixed(2)} excluded from valid cost. The source does not establish whether this was a credit or an error.`,
      })
    }
  }

  const metadata = { services: [...serviceNames].sort(), minDate: dates[0], maxDate: dates[dates.length - 1] }
  const days = datesBetween(metadata.minDate, metadata.maxDate)
  const observed = new Set(rows.map(row => `${row.date}|${row.service}`))
  for (const service of metadata.services) {
    for (const date of days) {
      if (!observed.has(`${date}|${service}`)) {
        issues.push({ kind: 'missing-day', date, service, detail: 'No accepted observation for this service-day.' })
      }
    }
  }

  return {
    rows,
    metadata,
    quality: {
      rawRecords: source.length,
      duplicatesRemoved,
      quarantinedRecords,
      acceptedServiceDays: observed.size,
      expectedServiceDays: days.length * metadata.services.length,
      issues: issues.sort((a, b) => a.date.localeCompare(b.date)),
    },
  }
}

export function loadDataset(): Dataset {
  return cleanDataset(JSON.parse(readFileSync('data/service-usage.json', 'utf8')))
}
