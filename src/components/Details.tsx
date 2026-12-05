import { ArrowUpRight, ChevronDown, ClipboardCheck, LayoutList } from 'lucide-react'
import type { Briefing, DataQuality, QualityIssue, ServiceSummary } from '../../shared/contracts'
import { count, currency, dateLabel, latency, percent } from '../format'

const labels: Record<QualityIssue['kind'], string> = {
  duplicate: 'Duplicate',
  quarantine: 'Quarantined',
  'missing-day': 'Missing observation',
  'missing-latency': 'Missing latency',
  'negative-cost': 'Cost excluded',
}

export function Comparison({ services, briefing, onService }: {
  services: ServiceSummary[]
  briefing: Briefing
  onService: (service: string) => void
}) {
  const sorted = [...services].sort((a, b) => (b.weightedErrorRate ?? -1) - (a.weightedErrorRate ?? -1))
  const degrading = new Set(briefing.alerts.map(alert => alert.service))
  const incomplete = new Set(briefing.unavailable.map(item => item.service))
  return <section className="panel comparison" aria-labelledby="comparison-heading">
    <div className="section-heading">
      <span className="section-icon"><LayoutList size={19} aria-hidden="true" /></span>
      <div><h2 id="comparison-heading">Service comparison</h2><p>Selected period, ordered by weighted error rate</p></div>
    </div>
    <div className="table-scroll" tabIndex={0} aria-label="Scrollable service comparison">
      <table aria-describedby="comparison-note">
        <thead>
          <tr>
            <th scope="col">Service</th><th className="service-status" scope="col">Status</th><th scope="col">Requests</th>
            <th scope="col" aria-sort="descending">Error rate</th>
            <th scope="col">Avg. daily p95 latency</th><th scope="col">Valid cost</th><th scope="col">Coverage</th>
          </tr>
        </thead>
        <tbody>{sorted.map(row => <tr key={row.service}>
          <th scope="row"><button className="text-button" type="button" onClick={() => onService(row.service)}>
            {row.service}<ArrowUpRight size={13} aria-hidden="true" />
          </button></th>
          <td className="service-status">
            {degrading.has(row.service) ? <span className="status-pill status-alert">Degrading</span>
              : incomplete.has(row.service) ? <span className="status-pill status-incomplete">Insufficient history</span>
              : <span className="status-pill">No alert</span>}
          </td>
          <td>{count.format(row.totalRequests)}</td>
          <td>{percent(row.weightedErrorRate)}</td>
          <td>{latency(row.averageDailyP95Ms)}</td>
          <td>{currency(row.totalValidCostUsd)}</td>
          <td>{row.coverage.observed}/{row.coverage.expected} days</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="chart-note" id="comparison-note">
      Status uses the morning briefing windows. “No alert” means both signals were evaluated and neither
      reached its threshold. Latency is the arithmetic mean of available daily p95 values.
    </p>
  </section>
}

export function QualityReport({ quality }: { quality: DataQuality }) {
  return <details className="panel quality">
    <summary className="section-heading">
      <span className="section-icon"><ClipboardCheck size={19} aria-hidden="true" /></span>
      <div>
        <h2>Data quality</h2>
        <p>Dataset-wide audit · {quality.acceptedServiceDays}/{quality.expectedServiceDays} accepted service-days</p>
      </div>
      <span className="status-pill">{quality.issues.length} findings</span>
      <ChevronDown className="quality-chevron" size={18} aria-hidden="true" />
    </summary>
    <div className="quality-body">
      <dl className="audit-counts">
        <div><dt>Raw records</dt><dd>{quality.rawRecords}</dd></div>
        <div><dt>Duplicates removed</dt><dd>{quality.duplicatesRemoved}</dd></div>
        <div><dt>Quarantined</dt><dd>{quality.quarantinedRecords}</dd></div>
        <div><dt>Accepted service-days</dt><dd>{quality.acceptedServiceDays}</dd></div>
      </dl>
      <ul className="quality-issues">
        {quality.issues.map((issue, index) => <li key={`${issue.kind}-${issue.date}-${index}`}>
          <span className="status-pill">{labels[issue.kind]}</span>
          <div><strong>{issue.service} · {dateLabel(issue.date, true)}</strong><p>{issue.detail}</p></div>
        </li>)}
      </ul>
    </div>
  </details>
}
