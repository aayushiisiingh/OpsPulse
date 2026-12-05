import { once } from 'node:events'
import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../server/app'
import { buildDashboard } from '../server/dashboard'
import { loadDataset } from '../server/dataset'
import { isDashboard, isMetadata } from '../src/api-validation'

const dataset = loadDataset()

describe('dashboard HTTP API', () => {
  let server: Server
  let origin: string

  beforeAll(async () => {
    server = createServer(createApp(dataset)).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Missing test HTTP port')
    origin = `http://127.0.0.1:${address.port}`
  })

  afterAll(async () => {
    if (server?.listening) await new Promise<void>((resolve, reject) =>
      server.close(error => error ? reject(error) : resolve()))
  })

  it.each([
    'service%5B%5D=search',
    'from%5Bdate%5D=2026-10-01',
    'service=%GG',
    'service=%FF',
    'service=search&service=ledger',
    'from=2026-10-01&%66rom=2026-10-01',
    'service=42',
    'from=2026-02-30',
  ])('rejects malformed or repeated parameters (%s)', async query => {
    const response = await fetch(`${origin}/api/dashboard?${query}`)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: expect.any(String) } })
  })

  it('preserves a valid empty result for a missing service-day', async () => {
    const response = await fetch(`${origin}/api/dashboard?service=web-gateway&from=2026-10-19&to=2026-10-19`)
    expect(response.status).toBe(200)
    const result: unknown = await response.json()
    expect(isDashboard(result)).toBe(true)
    expect(result).toMatchObject({
      coverage: { observed: 0, expected: 1 },
      kpis: { totalRequests: 0, weightedErrorRate: null, totalValidCostUsd: null },
    })
  })
})

it('rejects invalid successful API payloads, including malformed nested chart data', () => {
  const dashboard = buildDashboard(dataset, { from: '2026-10-01', to: '2026-10-30' })
  expect(isDashboard(dashboard)).toBe(true)
  expect(isDashboard({ error: { message: 'Unexpected response' } })).toBe(false)
  expect(isDashboard({ ...dashboard, trend: [{ ...dashboard.trend[0], date: '2026-02-30' }] })).toBe(false)
  expect(isMetadata(dataset.metadata)).toBe(true)
  expect(isMetadata({ ...dataset.metadata, services: ['search', 42] })).toBe(false)
})
