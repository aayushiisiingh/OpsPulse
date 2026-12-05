import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CheckCircle2, CircleAlert } from 'lucide-react'
import type { Briefing, Signal } from '../../shared/contracts'
import { dateLabel, latency, percent } from '../format'

const metricNames = { errorRate: 'Weighted error rate', latency: 'Average daily p95 latency' }

function Evidence({ signal }: { signal: Signal }) {
  const format = signal.metric === 'errorRate' ? percent : latency
  const absolute = signal.metric === 'errorRate'
    ? `${(signal.absoluteIncrease * 100).toFixed(2)} pp`
    : latency(signal.absoluteIncrease)

  return <div className="evidence">
    <p className="evidence-label">{metricNames[signal.metric]}</p>
    <p className="evidence-values">
      <span>{format(signal.baseline)}</span><ArrowRight size={14} aria-hidden="true" />
      <strong>{format(signal.current)}</strong>
    </p>
    <p className="signal-change">
      +{absolute}{signal.relativeIncrease === null ? ' from zero' : ` · +${Math.round(signal.relativeIncrease * 100)}%`}
      <span className="signal-days"> · {signal.baselineDays}/7 → {signal.currentDays}/7 days</span>
    </p>
  </div>
}

export function MorningBriefing({ briefing, onService }: {
  briefing: Briefing
  onService: (service: string) => void
}) {
  const noneEvaluable = briefing.checkedServices === 0
  return <section className="panel briefing" aria-labelledby="briefing-heading">
    <div className="section-heading">
      <span className="section-icon"><Activity size={20} aria-hidden="true" /></span>
      <div>
        <h2 id="briefing-heading">Morning briefing</h2>
        <p>
          {dateLabel(briefing.current.from)}–{dateLabel(briefing.current.to, true)}
          {' vs. '}
          {dateLabel(briefing.baseline.from)}–{dateLabel(briefing.baseline.to, true)}
        </p>
      </div>
      <span className={`status-pill ${briefing.alerts.length ? 'status-alert' : ''}`}>
        {briefing.alerts.length} {briefing.alerts.length === 1 ? 'alert' : 'alerts'}
      </span>
    </div>
    <div className="briefing-body">
      {briefing.alerts.map(alert => <article className={`alert-card ${alert.priority}`} key={alert.service}>
        <div className="alert-heading">
          <span className="alert-icon"><CircleAlert size={18} aria-hidden="true" /></span>
          <div>
            <h3>{alert.service}</h3>
            <span className="priority-label">{alert.priority === 'high' ? 'High' : 'Medium'} priority</span>
          </div>
          <button className="button button-neutral" type="button" onClick={() => onService(alert.service)}>
            Focus service <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="evidence-grid">
          {alert.signals.map(signal => <Evidence key={signal.metric} signal={signal} />)}
        </div>
        <div className="investigation">
          <ArrowDownRight size={16} aria-hidden="true" />
          <div>
            <strong>Start here</strong>
            <ul>{alert.signals.map(signal => <li key={signal.metric}>{signal.action}</li>)}</ul>
          </div>
        </div>
      </article>)}
      {briefing.alerts.length === 0 && <div className="briefing-state">
        {noneEvaluable ? <CircleAlert size={21} aria-hidden="true" /> : <CheckCircle2 size={21} aria-hidden="true" />}
        <div>
          <strong>{noneEvaluable ? 'Insufficient history' : 'No degradation flagged'}</strong>
          <p>{noneEvaluable
            ? `At least ${briefing.minimumDays} observed days per metric in each window are required.`
            : `Thresholds were evaluated for ${briefing.checkedServices} ${briefing.checkedServices === 1 ? 'service' : 'services'}.`}</p>
        </div>
      </div>}
      {!noneEvaluable && briefing.unavailable.length > 0 && <p className="briefing-note">
        Insufficient history for {briefing.unavailable.map(({ service, metrics }) =>
          `${service} (${metrics.map(metric => metricNames[metric].toLowerCase()).join(', ')})`).join('; ')}.
      </p>}
      <p className="briefing-note">The two seven-day windows are anchored to the end date and can include days before the selected start date.</p>
    </div>
  </section>
}
