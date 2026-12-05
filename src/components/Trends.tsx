import { ChartNoAxesCombined } from 'lucide-react'
import { CartesianGrid, Dot, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DateWindow, TrendPoint } from '../../shared/contracts'
import { dateLabel, latency, percent } from '../format'

const metrics = {
  weightedErrorRate: {
    label: 'Weighted error rate',
    format: percent,
    description: 'Daily errors divided by requests within the selected scope.',
    color: '#1776b0',
  },
  averageDailyP95Ms: {
    label: 'Average daily p95 latency',
    format: latency,
    description: 'Arithmetic mean of the available reported p95 latency values on each day.',
    color: '#6d50bb',
  },
} as const

export type TrendMetric = keyof typeof metrics

export function isIsolatedObservation(trend: TrendPoint[], metric: TrendMetric, index: number) {
  return trend[index]?.[metric] != null && trend[index - 1]?.[metric] == null &&
    trend[index + 1]?.[metric] == null
}

export default function Trends({ trend, recentWindow, metric, onMetricChange }: {
  trend: TrendPoint[]
  recentWindow: DateWindow
  metric: TrendMetric
  onMetricChange: (metric: TrendMetric) => void
}) {
  const selected = metrics[metric]
  const visibleDates = trend.filter(({ date }) => date >= recentWindow.from && date <= recentWindow.to)
  const firstHighlighted = visibleDates.at(0)?.date
  const lastHighlighted = visibleDates.at(-1)?.date
  const hasMetric = trend.some(point => point[metric] !== null)

  return <section className="panel trends" aria-labelledby="trends-heading">
    <div className="section-heading">
      <span className="section-icon"><ChartNoAxesCombined size={19} aria-hidden="true" /></span>
      <div><h2 id="trends-heading">Service trends</h2><p>Daily observations in the selected period</p></div>
      <label className="metric-picker">
        <span className="sr-only">Trend metric</span>
        <select className="filter-input" value={metric}
          onChange={event => onMetricChange(event.target.value as TrendMetric)}>
          {Object.entries(metrics).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
        </select>
      </label>
    </div>
    {hasMetric ? <div className="chart">
      <ResponsiveContainer width="100%" height={265} minWidth={0}>
        <LineChart data={trend} margin={{ top: 8, right: 17, bottom: 2, left: 2 }} accessibilityLayer>
          <CartesianGrid stroke="#e7eef5" strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="date" scale="band" tickFormatter={dateLabelForChart} tickLine={false} axisLine={false}
            minTickGap={25} tick={{ fontSize: 11, fill: '#53647a' }} />
          <YAxis tickFormatter={selected.format} tickLine={false} axisLine={false} width={72}
            tick={{ fontSize: 11, fill: '#53647a' }} />
          {firstHighlighted && lastHighlighted && <ReferenceArea x1={firstHighlighted} x2={lastHighlighted}
            className="recent-window" fill="#1776b0" fillOpacity={0.09} stroke="none" zIndex={0}
            pointerEvents="none" />}
          <Tooltip labelFormatter={label => dateLabel(String(label), true)}
            formatter={value => [typeof value === 'number' ? selected.format(value) : '—', selected.label]}
            contentStyle={{ borderColor: '#d7e3ee', borderRadius: 12, fontSize: 13 }} />
          <Line type="linear" dataKey={metric} name={selected.label} stroke={selected.color}
            strokeWidth={2.5} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false}
            dot={({ index, cx, cy }) => {
              if (!isIsolatedObservation(trend, metric, index)) return null
              return <Dot className="recharts-line-dot" cx={cx} cy={cy} r={4} fill={selected.color} />
            }} />
        </LineChart>
      </ResponsiveContainer>
    </div> : <p className="chart-empty">No observations for this metric in the selected period.</p>}
    {hasMetric && firstHighlighted && lastHighlighted && <p className="chart-note chart-window-key">
      <span aria-hidden="true" />
      Recent analysis window · {dateLabel(firstHighlighted)}
      {firstHighlighted !== lastHighlighted && `–${dateLabel(lastHighlighted)}`}
      {(firstHighlighted !== recentWindow.from || lastHighlighted !== recentWindow.to) && ' (visible dates)'}
    </p>}
    <p className="chart-note">{selected.description}</p>
  </section>
}

function dateLabelForChart(date: string) {
  return dateLabel(date)
}
