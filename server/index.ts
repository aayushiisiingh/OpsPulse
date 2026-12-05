import { createApp } from './app'
import { loadDataset } from './dataset'

const port = 3001
const host = '127.0.0.1'

function startupFailed(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error)
  console.error(`OpsPulse API could not start at http://${host}:${port}: ${detail}`)
  process.exitCode = 1
}

try {
  createApp(loadDataset()).listen(port, host, error => {
    if (error) startupFailed(error)
    else console.log(`OpsPulse API listening at http://${host}:${port}`)
  })
} catch (error) {
  startupFailed(error)
}
