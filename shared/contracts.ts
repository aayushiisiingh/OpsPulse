export interface Metadata {
  services: string[]
  minDate: string
  maxDate: string
}

export interface Filters {
  service?: string
  from: string
  to: string
}

export interface Kpis {
  totalRequests: number
  totalErrors: number
  weightedErrorRate: number | null
  totalValidCostUsd: number | null
  excludedCostCount: number
}

export interface Coverage {
  observed: number
  expected: number
}

export interface ServiceSummary extends Kpis {
  service: string
  coverage: Coverage
  averageDailyP95Ms: number | null
}

export interface TrendPoint extends Kpis {
  date: string
  averageDailyP95Ms: number | null
}

export interface QualityIssue {
  kind: 'duplicate' | 'quarantine' | 'missing-day' | 'missing-latency' | 'negative-cost'
  date: string
  service: string
  detail: string
}

export interface DataQuality {
  rawRecords: number
  duplicatesRemoved: number
  quarantinedRecords: number
  acceptedServiceDays: number
  expectedServiceDays: number
  issues: QualityIssue[]
}

export interface DateWindow {
  from: string
  to: string
}

export interface Signal {
  metric: 'errorRate' | 'latency'
  current: number
  baseline: number
  absoluteIncrease: number
  relativeIncrease: number | null
  currentDays: number
  baselineDays: number
  action: string
}

export interface ServiceAlert {
  service: string
  priority: 'high' | 'medium'
  signals: Signal[]
}

export interface Briefing {
  current: DateWindow
  baseline: DateWindow
  minimumDays: number
  checkedServices: number
  unavailable: Array<{ service: string; metrics: Signal['metric'][] }>
  alerts: ServiceAlert[]
}

export interface Dashboard {
  filters: Filters
  kpis: Kpis
  coverage: Coverage
  trend: TrendPoint[]
  services: ServiceSummary[]
  briefing: Briefing
  quality: DataQuality
}
