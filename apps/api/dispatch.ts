import { service } from '../../packages/contracts/index.js'
import { evaluate } from '../worker/thread.js'

export function dispatch(operation: string, input: unknown) {
  if (
    operation === 'wellEstimate' ||
    operation === 'purchaseCandidates' ||
    operation === 'simulate' ||
    operation === 'validateAction' ||
    operation === 'parse'
  ) {
    return evaluate(operation, input)
  }
  return service(operation, input)
}
