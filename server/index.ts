import { createApp } from './app'
import { loadDataset } from './dataset'

const port = Number(process.env.PORT ?? 3001)
const host = process.env.PORT === undefined ? '127.0.0.1' : '0.0.0.0'

function startupFailed(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error)
  console.error(`OpsPulse API could not start at http://${host}:${port}: ${detail}`)
  process.exitCode = 1
}

try {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535')
  }
  createApp(loadDataset()).listen(port, host, error => {
    if (error) startupFailed(error)
    else console.log(`OpsPulse API listening at http://${host}:${port}`)
  })
} catch (error) {
  startupFailed(error)
}
