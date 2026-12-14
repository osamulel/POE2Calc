import { parentPort } from 'node:worker_threads'
import { tsImport } from 'tsx/esm/api'

const { service } = await tsImport('../../packages/contracts/index.ts', import.meta.url)
parentPort.on('message', async ({ operation, input }) => {
  parentPort.postMessage({ progress: 40 })
  try {
    const result = await service(operation, input)
    parentPort.postMessage({ result })
  } catch (error) {
    if (error?.name === 'ZodError' || error?.constructor === Error) {
      parentPort.postMessage({ error: String(error.message).slice(0, 1200) })
    } else throw error
  }
})
