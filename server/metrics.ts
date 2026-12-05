import type { Kpis } from '../shared/contracts'
import type { Observation } from './dataset'

export function kpisFor(rows: Observation[]): Kpis {
  let totalRequests = 0
  let totalErrors = 0
  let costCents = 0
  let excludedCostCount = 0
  for (const row of rows) {
    totalRequests += row.requests
    totalErrors += row.errors
    if (row.cost_usd >= 0) costCents += Math.round(row.cost_usd * 100)
    else excludedCostCount++
  }
  return {
    totalRequests,
    totalErrors,
    weightedErrorRate: totalRequests ? totalErrors / totalRequests : null,
    totalValidCostUsd: rows.length > excludedCostCount ? costCents / 100 : null,
    excludedCostCount,
  }
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

export function groupByDate(rows: Observation[]): Map<string, Observation[]> {
  const groups = new Map<string, Observation[]>()
  for (const row of rows) {
    const group = groups.get(row.date) ?? []
    group.push(row)
    groups.set(row.date, group)
  }
  return groups
}

export function dailyP95(rows: Observation[]): number | null {
  return mean(rows.flatMap(row => row.p95_ms === null ? [] : [row.p95_ms]))
}
