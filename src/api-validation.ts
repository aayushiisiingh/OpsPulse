import type { Dashboard, Metadata } from '../shared/contracts'

type RecordValue = Record<string, unknown>

function record(value: unknown): value is RecordValue {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const text = (value: unknown): value is string => typeof value === 'string'
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const nullableNumber = (value: unknown) => value === null || number(value)
const fields = (value: RecordValue, keys: string[]) => keys.every(key => number(value[key]))
const list = (value: unknown, check: (item: unknown) => boolean) => Array.isArray(value) && value.every(check)
const metric = (value: unknown) => value === 'errorRate' || value === 'latency'

function date(value: unknown): value is string {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))) return false
  return new Date(value).toISOString().slice(0, 10) === value
}

function window(value: unknown): value is RecordValue {
  return record(value) && date(value.from) && date(value.to) && value.from <= value.to
}

function kpis(value: unknown): value is RecordValue {
  return record(value) && fields(value, ['totalRequests', 'totalErrors', 'excludedCostCount']) &&
    nullableNumber(value.weightedErrorRate) && nullableNumber(value.totalValidCostUsd)
}

function coverage(value: unknown) {
  return record(value) && fields(value, ['observed', 'expected'])
}

function signal(value: unknown) {
  return record(value) && metric(value.metric) && text(value.action) && nullableNumber(value.relativeIncrease) &&
    fields(value, ['current', 'baseline', 'absoluteIncrease', 'currentDays', 'baselineDays'])
}

function briefing(value: unknown) {
  return record(value) && window(value.current) && window(value.baseline) &&
    fields(value, ['minimumDays', 'checkedServices']) &&
    list(value.unavailable, item => record(item) && text(item.service) && list(item.metrics, metric)) &&
    list(value.alerts, item => record(item) && text(item.service) &&
      (item.priority === 'high' || item.priority === 'medium') && list(item.signals, signal))
}

function quality(value: unknown) {
  return record(value) &&
    fields(value, ['rawRecords', 'duplicatesRemoved', 'quarantinedRecords', 'acceptedServiceDays', 'expectedServiceDays']) &&
    list(value.issues, item => record(item) && date(item.date) && text(item.service) && text(item.detail) &&
      ['duplicate', 'quarantine', 'missing-day', 'missing-latency', 'negative-cost'].some(kind => kind === item.kind))
}

export function isMetadata(value: unknown): value is Metadata {
  return record(value) && list(value.services, text) && date(value.minDate) && date(value.maxDate) &&
    value.minDate <= value.maxDate
}

export function isDashboard(value: unknown): value is Dashboard {
  return record(value) && window(value.filters) && (value.filters.service === undefined || text(value.filters.service)) &&
    kpis(value.kpis) && coverage(value.coverage) && briefing(value.briefing) && quality(value.quality) &&
    list(value.trend, item => kpis(item) && date(item.date) && nullableNumber(item.averageDailyP95Ms)) &&
    list(value.services, item => kpis(item) && text(item.service) &&
      coverage(item.coverage) && nullableNumber(item.averageDailyP95Ms))
}
