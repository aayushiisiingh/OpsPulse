import type { Briefing, DateWindow, ServiceAlert, Signal } from '../shared/contracts'
import type { Observation } from './dataset'
import { shiftDate } from './dates'
import { dailyP95, groupByDate, kpisFor, mean } from './metrics'

const MINIMUM_DAYS = 5

const rules = {
  errorRate: {
    relative: 0.5,
    absolute: 0.005,
    action: 'Break down errors by route and status code, then check recent deploys and upstream failures.',
  },
  latency: {
    relative: 0.3,
    absolute: 100,
    action: 'Inspect slow routes and traces, then check dependency latency and resource saturation.',
  },
} as const

function summarizeWindow(rows: Observation[], window: DateWindow) {
  const inWindow = rows.filter(row => row.date >= window.from && row.date <= window.to)
  const byDate = [...groupByDate(inWindow).values()]
  const latencies = byDate.flatMap(day => {
    const latency = dailyP95(day)
    return latency === null ? [] : [latency]
  })
  return {
    errorRate: {
      value: kpisFor(inWindow).weightedErrorRate,
      days: byDate.filter(day => day.some(row => row.requests > 0)).length,
    },
    latency: { value: mean(latencies), days: latencies.length },
  }
}

export function buildBriefing(rows: Observation[], services: string[], end: string): Briefing {
  const current = { from: shiftDate(end, -6), to: end }
  const baseline = { from: shiftDate(end, -13), to: shiftDate(end, -7) }
  const unavailable: Briefing['unavailable'] = []
  const alerts: ServiceAlert[] = []

  for (const service of services) {
    const serviceRows = rows.filter(row => row.service === service)
    const recent = summarizeWindow(serviceRows, current)
    const previous = summarizeWindow(serviceRows, baseline)
    const signals: Signal[] = []
    const missingMetrics: Signal['metric'][] = []

    for (const metric of ['errorRate', 'latency'] as const) {
      const after = recent[metric]
      const before = previous[metric]
      if (after.days < MINIMUM_DAYS || before.days < MINIMUM_DAYS ||
          after.value === null || before.value === null) {
        missingMetrics.push(metric)
        continue
      }
      const rule = rules[metric]
      const absoluteIncrease = after.value - before.value
      const relativeIncrease = before.value === 0 ? null : absoluteIncrease / before.value
      const requiredIncrease = Math.max(rule.absolute, before.value * rule.relative)
      // Preserve inclusive thresholds when subtracting two rounded measurements.
      const roundingTolerance = Number.EPSILON * Math.max(after.value, before.value, requiredIncrease)
      if (absoluteIncrease + roundingTolerance < requiredIncrease) continue

      signals.push({
        metric, current: after.value, baseline: before.value,
        absoluteIncrease, relativeIncrease, currentDays: after.days,
        baselineDays: before.days, action: rule.action,
      })
    }

    if (missingMetrics.length) unavailable.push({ service, metrics: missingMetrics })
    if (signals.length) alerts.push({ service, priority: signals.length > 1 ? 'high' : 'medium', signals })
  }

  const severity = (alert: ServiceAlert) =>
    Math.max(...alert.signals.map(signal => signal.absoluteIncrease / rules[signal.metric].absolute))
  alerts.sort((a, b) =>
    b.signals.length - a.signals.length || severity(b) - severity(a) || a.service.localeCompare(b.service))
  return {
    current, baseline, minimumDays: MINIMUM_DAYS, alerts, unavailable,
    checkedServices: services.length - unavailable.filter(item => item.metrics.length === 2).length,
  }
}
