import type { GitHubRepository, PullRequestData, PullRequestFilter, PullRequestListItem, PullRequestPage } from '@lvce-editor/pull-request-shared'
import type { Rpc } from '@lvce-editor/rpc'
import { createRpc as createExtensionRpc } from '@lvce-editor/api'

type GetRpc = () => Promise<Pick<Rpc, 'invoke'>>

export interface GitHubWorkerRpc {
  readonly clearPullRequestData: () => Promise<void>
  readonly fetchPullRequest: (url: string) => Promise<PullRequestData>
  readonly fetchPullRequestFileDiff: (url: string, filename: string) => Promise<string | undefined>
  readonly fetchPullRequestPage: (repository: GitHubRepository, state: PullRequestFilter, page: number) => Promise<PullRequestPage>
  readonly fetchPullRequests: (repository: GitHubRepository, state: PullRequestFilter) => Promise<readonly PullRequestListItem[]>
  readonly mutatePullRequest: (token: string, action: 'archive' | 'close' | 'unarchive', pullRequestId: string) => Promise<void>
  readonly setPullRequestData: (url: string, data: PullRequestData) => Promise<void>
  readonly setPullRequestError: (url: string, message: string) => Promise<void>
  readonly setPullRequestFileDiff: (url: string, filename: string, diff: string) => Promise<void>
  readonly setPullRequestListData: (owner: string, repo: string, state: PullRequestFilter, data: readonly PullRequestListItem[]) => Promise<void>
  readonly setPullRequestListError: (owner: string, repo: string, state: PullRequestFilter, message: string) => Promise<void>
  readonly setPullRequestListResponse: (owner: string, repo: string, state: PullRequestFilter, data: unknown) => Promise<void>
  readonly setPullRequestResponse: (url: string, pullRequest: unknown, commits: unknown, files: unknown, checks?: unknown) => Promise<void>
  readonly validatePullRequestUrl: (url: string) => Promise<void>
}

export const create = (getRpc: GetRpc): GitHubWorkerRpc => {
  const invoke = async <T>(method: string, ...params: readonly unknown[]): Promise<T> => {
    const rpc = await getRpc()
    return rpc.invoke(method, ...params)
  }

  return {
    clearPullRequestData(): Promise<void> {
      return invoke('GitHub.clearPullRequestData')
    },
    fetchPullRequest(url: string): Promise<PullRequestData> {
      return invoke('GitHub.fetchPullRequest', url)
    },
    fetchPullRequestFileDiff(url: string, filename: string): Promise<string | undefined> {
      return invoke('GitHub.fetchPullRequestFileDiff', url, filename)
    },
    fetchPullRequestPage(repository: GitHubRepository, state: PullRequestFilter, page: number): Promise<PullRequestPage> {
      return invoke('GitHub.fetchPullRequestPage', repository, state, page)
    },
    fetchPullRequests(repository: GitHubRepository, state: PullRequestFilter): Promise<readonly PullRequestListItem[]> {
      return invoke('GitHub.fetchPullRequests', repository, state)
    },
    mutatePullRequest(token: string, action: 'archive' | 'close' | 'unarchive', pullRequestId: string): Promise<void> {
      return invoke('GitHub.mutatePullRequest', token, action, pullRequestId)
    },
    setPullRequestData(url: string, data: PullRequestData): Promise<void> {
      return invoke('GitHub.setPullRequestData', url, data)
    },
    setPullRequestError(url: string, message: string): Promise<void> {
      return invoke('GitHub.setPullRequestError', url, message)
    },
    setPullRequestFileDiff(url: string, filename: string, diff: string): Promise<void> {
      return invoke('GitHub.setPullRequestFileDiff', url, filename, diff)
    },
    setPullRequestListData(owner: string, repo: string, state: PullRequestFilter, data: readonly PullRequestListItem[]): Promise<void> {
      return invoke('GitHub.setPullRequestListData', owner, repo, state, data)
    },
    setPullRequestListError(owner: string, repo: string, state: PullRequestFilter, message: string): Promise<void> {
      return invoke('GitHub.setPullRequestListError', owner, repo, state, message)
    },
    setPullRequestListResponse(owner: string, repo: string, state: PullRequestFilter, data: unknown): Promise<void> {
      return invoke('GitHub.setPullRequestListResponse', owner, repo, state, data)
    },
    setPullRequestResponse(url: string, pullRequest: unknown, commits: unknown, files: unknown, checks?: unknown): Promise<void> {
      return invoke('GitHub.setPullRequestResponse', url, pullRequest, commits, files, ...(checks === undefined ? [] : [checks]))
    },
    validatePullRequestUrl(url: string): Promise<void> {
      return invoke('GitHub.validatePullRequestUrl', url)
    },
  }
}

const githubWorkerRpcState: { rpcPromise: Promise<Rpc> | undefined } = {
  rpcPromise: undefined,
}

const getRpc = (): Promise<Rpc> => {
  githubWorkerRpcState.rpcPromise ||= createExtensionRpc({
    commandMap: {},
    contentSecurityPolicy: ["default-src 'none'", 'connect-src https://api.github.com https://lvce-editor.dev', "script-src 'self'"],
    name: 'GitHub Worker',
    url: new URL('githubWorkerMain.js', import.meta.url).href,
  })
  return githubWorkerRpcState.rpcPromise
}

export const {
  clearPullRequestData,
  fetchPullRequest,
  fetchPullRequestFileDiff,
  fetchPullRequestPage,
  fetchPullRequests,
  mutatePullRequest,
  setPullRequestData,
  setPullRequestError,
  setPullRequestFileDiff,
  setPullRequestListData,
  setPullRequestListError,
  setPullRequestListResponse,
  setPullRequestResponse,
  validatePullRequestUrl,
} = create(getRpc)

export const createRequest = async (token: string, path: string, body?: unknown): Promise<Readonly<Record<string, unknown>>> => {
  const rpc = await getRpc()
  return rpc.invoke('GitHub.createRequest', token, path, body)
}
export const setCreateResponses = async (responses: unknown): Promise<void> => {
  const rpc = await getRpc()
  await rpc.invoke('GitHub.setCreateResponses', responses)
}
export const getCreateRequests = async (): Promise<unknown> => {
  const rpc = await getRpc()
  return rpc.invoke('GitHub.getCreateRequests')
}
