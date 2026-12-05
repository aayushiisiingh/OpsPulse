import type { Filters } from '../shared/contracts'
import { isDashboard, isMetadata } from './api-validation'

async function get<T>(url: string, signal: AbortSignal, validate: (value: unknown) => value is T): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error?.message ?? 'The OpsPulse API is unavailable. Try again.')
  }
  const body: unknown = await response.json().catch(() => null)
  if (!validate(body)) throw new Error('The OpsPulse API returned an invalid response. Try again.')
  return body
}

export function getMetadata(signal: AbortSignal) {
  return get('/api/metadata', signal, isMetadata)
}

export function getDashboard(filters: Filters, signal: AbortSignal) {
  const query = new URLSearchParams({ from: filters.from, to: filters.to })
  if (filters.service) query.set('service', filters.service)
  return get(`/api/dashboard?${query}`, signal, isDashboard)
}
