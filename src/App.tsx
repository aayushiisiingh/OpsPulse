import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Activity, CalendarDays, CircleAlert, Inbox, Layers3, Wallet } from 'lucide-react'
import type { Dashboard, Filters, Metadata } from '../shared/contracts'
import { getDashboard, getMetadata } from './api'
import { MorningBriefing } from './components/Briefing'
import { Comparison, QualityReport } from './components/Details'
import { DashboardFilters } from './components/Filters'
import type { TrendMetric } from './components/Trends'
import { count, currency, dateLabel, percent } from './format'

const Trends = lazy(() => import('./components/Trends'))

type Result<T> = { data: T; error?: never } | { data?: never; error: string }

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}

function KpiCards({ dashboard }: { dashboard: Dashboard }) {
  const { kpis, coverage } = dashboard
  const cards = [
    {
      title: 'Total requests', value: count.format(kpis.totalRequests), Icon: Layers3, tone: 'blue',
      detail: `${coverage.observed} of ${coverage.expected} service-days observed`,
    },
    {
      title: 'Weighted error rate', value: percent(kpis.weightedErrorRate), Icon: Activity, tone: 'amber',
      detail: `${count.format(kpis.totalErrors)} errors across observed requests`,
    },
    {
      title: 'Valid operating cost', value: currency(kpis.totalValidCostUsd), Icon: Wallet, tone: 'teal',
      detail: kpis.excludedCostCount
        ? `${kpis.excludedCostCount} negative cost ${kpis.excludedCostCount === 1 ? 'entry' : 'entries'} excluded`
        : 'Sum of recorded nonnegative costs',
    },
  ]

  return <section className="kpi-grid" aria-label="Key performance indicators">
    {cards.map(({ title, value, Icon, tone, detail }) => <article className="panel kpi" key={title}>
      <div className="kpi-heading"><h2>{title}</h2><span className={`kpi-icon ${tone}`}>
        <Icon size={20} aria-hidden="true" />
      </span></div>
      <p className="kpi-value">{value}</p>
      <p className="kpi-detail">{detail}</p>
    </article>)}
  </section>
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="panel state" role="alert">
    <CircleAlert size={26} aria-hidden="true" />
    <h2>Couldn’t load operations data</h2>
    <p>{message}</p>
    <button className="button button-neutral" type="button" onClick={onRetry}>Try again</button>
  </div>
}

function LoadingState() {
  return <div className="panel state" role="status">
    <Activity size={26} aria-hidden="true" /><h2>Loading operations data…</h2>
  </div>
}

export default function App() {
  const [metadataResult, setMetadataResult] = useState<Result<Metadata>>()
  const [metadataAttempt, setMetadataAttempt] = useState(0)
  const [dashboardResult, setDashboardResult] = useState<(Result<Dashboard> & { key: string })>()
  const [dashboardAttempt, setDashboardAttempt] = useState(0)
  const [filters, setFilters] = useState<Filters>()
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('weightedErrorRate')
  const serviceTrigger = useRef<HTMLButtonElement>(null)
  const metadata = metadataResult?.data
  const validRange = Boolean(filters?.from && filters.to && filters.from <= filters.to)
  const requestKey = JSON.stringify([filters, dashboardAttempt])
  const result = dashboardResult?.key === requestKey ? dashboardResult : undefined

  useEffect(() => {
    const controller = new AbortController()
    getMetadata(controller.signal).then(data => {
      if (controller.signal.aborted) return
      setFilters({ from: data.minDate, to: data.maxDate })
      setMetadataResult({ data })
    }).catch(error => {
      if (!controller.signal.aborted) setMetadataResult({ error: errorMessage(error) })
    })
    return () => controller.abort()
  }, [metadataAttempt])

  useEffect(() => {
    if (!filters || !validRange) return
    const controller = new AbortController()
    getDashboard(filters, controller.signal).then(data => {
      if (!controller.signal.aborted) setDashboardResult({ key: requestKey, data })
    }).catch(error => {
      if (!controller.signal.aborted) setDashboardResult({ key: requestKey, error: errorMessage(error) })
    })
    return () => controller.abort()
  }, [filters, requestKey, validRange])

  function focusService(service: string) {
    serviceTrigger.current?.focus()
    setFilters(current => current ? { ...current, service } : current)
  }

  return <>
    <header className="site-header">
      <div className="shell header-inner">
        <div className="brand"><span className="brand-icon"><Activity size={26} aria-hidden="true" /></span>
          <span>OpsPulse</span>
        </div>
        {metadata && <div className="dataset-chip">
          <CalendarDays size={15} aria-hidden="true" />
          <span>{dateLabel(metadata.minDate)}–{dateLabel(metadata.maxDate, true)}</span>
        </div>}
      </div>
    </header>
    <main className="shell workspace">
      <div className="page-heading">
        <div><h1>Service operations</h1><p>Review service health, request volume, and operating cost.</p></div>
      </div>
      {metadataResult?.error && <ErrorState message={metadataResult.error} onRetry={() => {
        setMetadataResult(undefined)
        setMetadataAttempt(current => current + 1)
      }} />}
      {!metadataResult && <LoadingState />}
      {metadata && filters && <>
        <DashboardFilters metadata={metadata} filters={filters} onChange={setFilters} serviceTrigger={serviceTrigger} />
        {!validRange ? <div className="panel state" role="status">
          <CircleAlert size={26} aria-hidden="true" /><h2>Check the date range</h2>
          <p>Enter both dates with the start date on or before the end date.</p>
        </div> : !result ? <LoadingState /> : result.error ? <ErrorState message={result.error}
          onRetry={() => setDashboardAttempt(current => current + 1)} /> : result.data && <>
          {result.data.coverage.observed > 0 ? <KpiCards dashboard={result.data} /> : <div className="panel state" role="status">
            <Inbox size={26} aria-hidden="true" />
            <h2>No observations in this period</h2>
            <p>Try a wider date range or choose another service.</p>
            <button className="button button-neutral" type="button"
              onClick={() => setFilters({ from: metadata.minDate, to: metadata.maxDate })}>Reset filters</button>
          </div>}
          <MorningBriefing briefing={result.data.briefing} onService={focusService} />
          {result.data.coverage.observed > 0 && <>
            <Suspense fallback={<div className="panel state" role="status">Loading chart…</div>}>
              <Trends trend={result.data.trend} recentWindow={result.data.briefing.current}
                metric={trendMetric} onMetricChange={setTrendMetric} />
            </Suspense>
            <Comparison services={result.data.services} briefing={result.data.briefing} onService={focusService} />
          </>}
          <QualityReport quality={result.data.quality} />
        </>}
      </>}
    </main>
  </>
}
