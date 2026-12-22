import { afterEach, expect, test } from '@jest/globals'
import {
  clearPullRequestData,
  getMockPullRequestList,
  getMockPullRequest,
  getMockPullRequestFileDiff,
  getPullRequestApiUrl,
  setPullRequestData,
  setPullRequestError,
  setPullRequestListResponse,
  setPullRequestResponse,
  setPullRequestFileDiff,
} from '../src/parts/PullRequestMockRegistry/PullRequestMockRegistry.ts'

afterEach(() => {
  clearPullRequestData()
})

test('setPullRequestData stores mock data by normalized api url', () => {
  const data = {
    baseBranch: 'main',
    commits: [],
    description: 'description',
    files: [],
    headBranch: 'feature',
    title: 'Add feature',
  }

  setPullRequestData('https://github.com/owner/repo/pull/7', data)

  expect(getMockPullRequest('https://github.com/owner/repo/pull/7')).toStrictEqual({
    data,
    type: 'data',
  })
  expect(getPullRequestApiUrl('https://github.com/owner/repo/pull/7')).toBe('https://api.github.com/repos/owner/repo/pulls/7')
})

test('setPullRequestError stores mock error', () => {
  setPullRequestError('https://github.com/owner/repo/pull/7', 'Not Found')

  expect(getMockPullRequest('https://github.com/owner/repo/pull/7')).toStrictEqual({
    message: 'Not Found',
    type: 'error',
  })
})

test('clearPullRequestData removes mock data', () => {
  setPullRequestError('https://github.com/owner/repo/pull/7', 'Not Found')

  clearPullRequestData()

  expect(getMockPullRequest('https://github.com/owner/repo/pull/7')).toBeUndefined()
})

test('setPullRequestFileDiff stores a file diff by normalized pull request url', () => {
  setPullRequestFileDiff('https://github.com/owner/repo/pull/7', 'src/large.ts', '@@ -1 +1 @@')

  expect(getMockPullRequestFileDiff('https://github.com/owner/repo/pull/7', 'src/large.ts')).toBe('@@ -1 +1 @@')
})

test('getMockPullRequest normalizes equivalent urls', () => {
  const data = {
    baseBranch: 'main',
    commits: [],
    description: 'description',
    files: [],
    headBranch: 'feature',
    title: 'Add feature',
  }
  setPullRequestData('https://github.com/owner/repo/pull/7?tab=files', data)

  expect(getMockPullRequest('https://github.com/owner/repo/pull/7')).toStrictEqual({
    data,
    type: 'data',
  })
})

test('setPullRequestResponse stores raw github responses', () => {
  setPullRequestResponse('https://github.com/owner/repo/pull/7', { title: 'Title' }, [], [])

  expect(getMockPullRequest('https://github.com/owner/repo/pull/7')).toStrictEqual({
    checks: [],
    commits: [],
    files: [],
    pullRequest: { title: 'Title' },
    type: 'response',
  })
})

test('setPullRequestListResponse stores a raw github list response', () => {
  setPullRequestListResponse('owner', 'repo', 'open', { items: [] })

  expect(getMockPullRequestList('owner', 'repo', 'open')).toStrictEqual({
    data: { items: [] },
    type: 'listResponse',
  })
})
