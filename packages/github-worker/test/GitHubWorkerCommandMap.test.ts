import { expect, test } from '@jest/globals'
import { commandMap } from '../src/parts/GitHubWorkerCommandMap/GitHubWorkerCommandMap.ts'

test('exposes github logic over rpc', () => {
  expect(Object.keys(commandMap).toSorted((a, b) => a.localeCompare(b))).toStrictEqual(
    [
      'GitHub.createRequest',
      'GitHub.setCreateResponses',
      'GitHub.getCreateRequests',
      'GitHub.clearPullRequestData',
      'GitHub.fetchPullRequest',
      'GitHub.fetchPullRequestFileDiff',
      'GitHub.fetchPullRequests',
      'GitHub.fetchPullRequestPage',
      'GitHub.mutatePullRequest',
      'GitHub.setPullRequestData',
      'GitHub.setPullRequestError',
      'GitHub.setPullRequestListData',
      'GitHub.setPullRequestListError',
      'GitHub.setPullRequestListResponse',
      'GitHub.setPullRequestResponse',
      'GitHub.setPullRequestFileDiff',
      'GitHub.validatePullRequestUrl',
    ].toSorted((a, b) => a.localeCompare(b)),
  )
})
