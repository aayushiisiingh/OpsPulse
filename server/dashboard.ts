import type { Dashboard, Filters } from '../shared/contracts'
import type { Dataset, Observation } from './dataset'
import { datesBetween } from './dates'
import { buildBriefing } from './alerts'
import { dailyP95, groupByDate, kpisFor, mean } from './metrics'

function serviceDays(rows: Observation[]): number {
  return new Set(rows.map(row => `${row.date}|${row.service}`)).size
}

export function buildDashboard(dataset: Dataset, filters: Filters): Dashboard {
  const services = filters.service ? [filters.service] : dataset.metadata.services
  const eligibleRows = filters.service
    ? dataset.rows.filter(row => row.service === filters.service)
    : dataset.rows
  const rows = eligibleRows.filter(row => row.date >= filters.from && row.date <= filters.to)
  const from = filters.from < dataset.metadata.minDate ? dataset.metadata.minDate : filters.from
  const to = filters.to > dataset.metadata.maxDate ? dataset.metadata.maxDate : filters.to
  const days = datesBetween(from, to)
  const byDate = groupByDate(rows)

  return {
    filters,
    kpis: kpisFor(rows),
    coverage: { observed: serviceDays(rows), expected: days.length * services.length },
    trend: days.map(date => {
      const daily = byDate.get(date) ?? []
      return { date, ...kpisFor(daily), averageDailyP95Ms: dailyP95(daily) }
    }),
    services: services.map(service => {
      const serviceRows = rows.filter(row => row.service === service)
      const dailyLatencies = [...groupByDate(serviceRows).values()].flatMap(day => {
        const value = dailyP95(day)
        return value === null ? [] : [value]
      })
      return {
        service,
        ...kpisFor(serviceRows),
        coverage: { observed: serviceDays(serviceRows), expected: days.length },
        averageDailyP95Ms: mean(dailyLatencies),
      }
    }),
    briefing: buildBriefing(eligibleRows, services, filters.to),
    quality: dataset.quality,
  }
}
