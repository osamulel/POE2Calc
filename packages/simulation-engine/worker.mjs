import { parentPort, workerData } from 'node:worker_threads'
import { tsImport } from 'tsx/esm/api'

const { batch } = await tsImport('./index.ts', import.meta.url)
const { graph, strategy, settings } = workerData
parentPort.on('message', (task) => parentPort.postMessage(batch(graph, strategy, settings, task)))
