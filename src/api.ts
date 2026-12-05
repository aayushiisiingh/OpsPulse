import type { Dashboard, Filters, Metadata } from '../shared/contracts'

async function get<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error?.message ?? 'The OpsPulse API is unavailable. Try again.')
  }
  return response.json() as Promise<T>
}

export function getMetadata(signal: AbortSignal) {
  return get<Metadata>('/api/metadata', signal)
}

export function getDashboard(filters: Filters, signal: AbortSignal) {
  const query = new URLSearchParams({ from: filters.from, to: filters.to })
  if (filters.service) query.set('service', filters.service)
  return get<Dashboard>(`/api/dashboard?${query}`, signal)
}
