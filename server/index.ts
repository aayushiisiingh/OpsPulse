import { createApp } from './app'
import { loadDataset } from './dataset'

const port = 3001
createApp(loadDataset()).listen(port, '127.0.0.1', () => {
  console.log(`OpsPulse API listening at http://127.0.0.1:${port}`)
})
