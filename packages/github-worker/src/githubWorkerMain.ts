import { WebWorkerRpcClient } from '@lvce-editor/rpc'
import { commandMap } from './parts/GitHubWorkerCommandMap/GitHubWorkerCommandMap.ts'

const main = async (): Promise<void> => {
  await WebWorkerRpcClient.create({
    commandMap,
  })
}

main()
