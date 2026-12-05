import { ChartNoAxesCombined } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TrendPoint } from '../../shared/contracts'
import { dateLabel, latency, percent } from '../format'

const metrics = {
  weightedErrorRate: {
    label: 'Weighted error rate',
    format: percent,
    description: 'Daily errors divided by requests within the selected scope.',
    color: '#1776b0',
  },
  averageDailyP95Ms: {
    label: 'Average daily p95',
    format: latency,
    description: 'Mean of the available reported p95 values on each day.',
    color: '#6d50bb',
  },
} as const

export type TrendMetric = keyof typeof metrics

export default function Trends({ trend, metric, onMetricChange }: {
  trend: TrendPoint[]
  metric: TrendMetric
  onMetricChange: (metric: TrendMetric) => void
}) {
  const selected = metrics[metric]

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
    {trend.some(point => point[metric] !== null) ? <div className="chart">
      <ResponsiveContainer width="100%" height={265} minWidth={0}>
        <LineChart data={trend} margin={{ top: 8, right: 17, bottom: 2, left: 2 }} accessibilityLayer>
          <CartesianGrid stroke="#e7eef5" strokeDasharray="4 4" vertical={false} />
          <XAxis dataKey="date" tickFormatter={dateLabelForChart} tickLine={false} axisLine={false}
            minTickGap={25} tick={{ fontSize: 11, fill: '#53647a' }} />
          <YAxis tickFormatter={selected.format} tickLine={false} axisLine={false} width={72}
            tick={{ fontSize: 11, fill: '#53647a' }} />
          <Tooltip labelFormatter={label => dateLabel(String(label), true)}
            formatter={value => [typeof value === 'number' ? selected.format(value) : '—', selected.label]}
            contentStyle={{ borderColor: '#d7e3ee', borderRadius: 12, fontSize: 13 }} />
          <Line type="linear" dataKey={metric} name={selected.label} stroke={selected.color}
            strokeWidth={2.5} dot={trend.length === 1} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div> : <p className="chart-empty">No observations for this metric in the selected period.</p>}
    <p className="chart-note">{selected.description}</p>
  </section>
}

function dateLabelForChart(date: string) {
  return dateLabel(date)
}
