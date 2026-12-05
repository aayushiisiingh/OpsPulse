import { resolve } from 'node:path'
import express from 'express'
import type { Dataset } from './dataset'
import { buildDashboard } from './dashboard'
import { isDate } from './dates'

export function createApp(dataset: Dataset) {
  const app = express()
  app.disable('x-powered-by')
  app.get('/api/metadata', (_request, response) => response.json(dataset.metadata))

  app.get('/api/dashboard', (request, response) => {
    const allowed = ['service', 'from', 'to']
    const seen = new Set<string>()
    const queryStart = request.originalUrl.indexOf('?')
    const query = queryStart === -1 ? '' : request.originalUrl.slice(queryStart + 1)
    const params = new URLSearchParams(query)
    try {
      decodeURIComponent(query)
      for (const name of params.keys()) {
        if (allowed.includes(name) && !seen.has(name)) {
          seen.add(name)
        } else {
          response.status(400).json({
            error: { code: 'INVALID_QUERY', message: 'Use each supported query parameter at most once.' },
          })
          return
        }
      }
    } catch {
      response.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Malformed query encoding.' } })
      return
    }
    const service = params.get('service') ?? undefined
    const from = params.get('from') ?? dataset.metadata.minDate
    const to = params.get('to') ?? dataset.metadata.maxDate
    if (service !== undefined && !dataset.metadata.services.includes(service)) {
      response.status(400).json({ error: { code: 'INVALID_SERVICE', message: 'Choose a known service.' } })
      return
    }
    if (!isDate(from) || !isDate(to) || from > to) {
      response.status(400).json({
        error: { code: 'INVALID_DATE_RANGE', message: 'Enter valid dates with the start on or before the end.' },
      })
      return
    }
    response.json(buildDashboard(dataset, { service, from, to }))
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: { code: 'NOT_FOUND', message: 'API endpoint not found.' } })
  })
  app.use(express.static(resolve('dist/web')))
  return app
}
