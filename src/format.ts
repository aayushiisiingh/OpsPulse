export const count = new Intl.NumberFormat('en-US')
export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fullDay = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

export function dateLabel(date: string, includeYear = false) {
  return (includeYear ? fullDay : day).format(new Date(date))
}

export function percent(value: number | null) {
  return value === null ? '—' : `${(100 * value).toFixed(2)}%`
}

export function currency(value: number | null) {
  return value === null ? '—' : money.format(value)
}

export function latency(value: number | null) {
  return value === null ? '—' : `${decimal.format(value)} ms`
}
