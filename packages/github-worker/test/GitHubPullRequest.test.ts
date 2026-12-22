import { afterEach, expect, jest, test } from '@jest/globals'
import {
  fetchPullRequest,
  fetchPullRequestFileDiff,
  toPullRequestCommit,
  toPullRequestData,
  toPullRequestFile,
} from '../src/parts/GitHubPullRequest/GitHubPullRequest.ts'
import {
  clearPullRequestData,
  setPullRequestData,
  setPullRequestError,
  setPullRequestResponse,
} from '../src/parts/PullRequestMockRegistry/PullRequestMockRegistry.ts'

afterEach(() => {
  clearPullRequestData()
})

const createNotFoundFetch = async (): Promise<Response> => {
  return {
    json: async () => ({
      message: 'Not Found',
    }),
    ok: false,
    status: 404,
  } as Response
}

const createDiffFetch = (): { readonly calls: readonly unknown[]; readonly fetchFn: typeof fetch } => {
  const calls: unknown[] = []
  const fetchFn: typeof fetch = async (...args: readonly unknown[]): Promise<Response> => {
    calls.push(args)
    return {
      ok: true,
      status: 200,
      text: async () =>
        `diff --git a/src/large.ts b/src/large.ts\nindex 123..456 100644\n--- a/src/large.ts\n+++ b/src/large.ts\n@@ -1 +1 @@\n-old\n+new\ndiff --git a/src/other.ts b/src/other.ts\n--- a/src/other.ts\n+++ b/src/other.ts\n@@ -1 +1 @@\n-old\n+other`,
    } as unknown as Response
  }
  return { calls, fetchFn }
}

const createBinaryDiffFetch: typeof fetch = async (): Promise<Response> => {
  return {
    ok: true,
    status: 200,
    text: async () => 'diff --git a/image.png b/image.png\nBinary files differ',
  } as Response
}

test('toPullRequestData maps github response', () => {
  expect(
    toPullRequestData({
      base: {
        ref: 'main',
      },
      body: 'description',
      head: {
        ref: 'feature',
      },
      title: 'Add feature',
    }),
  ).toStrictEqual({
    baseBranch: 'main',
    commits: [],
    description: 'description',
    files: [],
    headBranch: 'feature',
    title: 'Add feature',
  })
})

test('toPullRequestCommit maps github response', () => {
  expect(
    toPullRequestCommit({
      author: { login: 'test-user' },
      commit: {
        author: { name: 'Test User' },
        message: 'Add detail tabs',
      },
      sha: '1234567890abcdef',
    }),
  ).toStrictEqual({
    author: 'test-user',
    message: 'Add detail tabs',
    sha: '1234567890abcdef',
  })
})

test('toPullRequestFile maps github response', () => {
  expect(
    toPullRequestFile({
      additions: 8,
      deletions: 3,
      filename: 'src/detail.ts',
      patch: '@@ -1 +1 @@',
      status: 'modified',
    }),
  ).toStrictEqual({
    additions: 8,
    deletions: 3,
    filename: 'src/detail.ts',
    patch: '@@ -1 +1 @@',
    status: 'modified',
  })
})

test('fetchPullRequest fetches public github pull request', async () => {
  const calls: unknown[] = []
  const fetchFn: typeof fetch = async (...args: readonly unknown[]): Promise<Response> => {
    const [url, options] = args as readonly [URL | RequestInfo, Readonly<RequestInit> | undefined]
    let requestUrl: string
    if (typeof url === 'string') {
      requestUrl = url
    } else if (url instanceof URL) {
      requestUrl = url.href
    } else {
      requestUrl = url.url
    }
    calls.push([requestUrl, options])
    let json: unknown
    if (requestUrl.endsWith('/check-runs?per_page=100')) {
      json = {
        check_runs: [{ conclusion: 'success', details_url: 'https://github.com/owner/repo/actions/runs/1', name: 'lint', status: 'completed' }],
      }
    } else if (requestUrl.endsWith('/commits?per_page=100')) {
      json = [
        {
          author: { login: 'test-user' },
          commit: { message: 'Add feature' },
          sha: '1234567890abcdef',
        },
      ]
    } else if (requestUrl.endsWith('/files?per_page=100')) {
      json = [
        {
          additions: 2,
          deletions: 1,
          filename: 'src/feature.ts',
          patch: '@@ -1 +1 @@',
          status: 'modified',
        },
      ]
    } else {
      json = {
        base: {
          ref: 'main',
        },
        body: 'description',
        head: {
          ref: 'feature',
          sha: 'abcdef1234567890',
        },
        title: 'Add feature',
      }
    }
    return {
      headers: { get: () => null },
      json: async () => json,
      ok: true,
      status: 200,
    } as unknown as Response
  }

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)).resolves.toStrictEqual({
    baseBranch: 'main',
    checks: [{ conclusion: 'success', detailsUrl: 'https://github.com/owner/repo/actions/runs/1', name: 'lint', status: 'completed' }],
    checksStatus: 'loaded',
    commits: [
      {
        author: 'test-user',
        message: 'Add feature',
        sha: '1234567890abcdef',
      },
    ],
    description: 'description',
    files: [
      {
        additions: 2,
        deletions: 1,
        filename: 'src/feature.ts',
        patch: '@@ -1 +1 @@',
        status: 'modified',
      },
    ],
    headBranch: 'feature',
    title: 'Add feature',
  })
  expect(calls).toStrictEqual([
    [
      'https://api.github.com/repos/owner/repo/pulls/7',
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      },
    ],
    [
      'https://api.github.com/repos/owner/repo/pulls/7/commits?per_page=100',
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      },
    ],
    [
      'https://api.github.com/repos/owner/repo/pulls/7/files?per_page=100',
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      },
    ],
    [
      'https://api.github.com/repos/owner/repo/commits/abcdef1234567890/check-runs?per_page=100',
      { headers: { Accept: 'application/vnd.github+json' } },
    ],
  ])
})

test('fetchPullRequest keeps check failures separate from pull request detail', async () => {
  let requestIndex = 0
  const fetchFn: typeof fetch = async (): Promise<Response> => {
    const currentRequest = requestIndex++
    if (currentRequest === 3) {
      return { json: async () => ({ message: 'Unavailable' }), ok: false, status: 500 } as Response
    }
    const json = currentRequest === 1 || currentRequest === 2 ? [] : { head: { sha: 'head-sha' } }
    return { headers: { get: () => null }, json: async () => json, ok: true, status: 200 } as unknown as Response
  }
  const data = await fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)
  expect(requestIndex).toBe(4)
  expect(data.checksStatus).toBe('unavailable')
  expect(data.checks).toStrictEqual([])
})

test('fetchPullRequest follows check run pagination for the current head', async () => {
  let requestIndex = 0
  const fetchFn: typeof fetch = async (): Promise<Response> => {
    const currentRequest = requestIndex++
    if (currentRequest >= 3) {
      const secondPage = currentRequest === 4
      return {
        headers: {
          get: () => (secondPage ? null : '<https://api.github.com/repos/owner/repo/commits/head-sha/check-runs?per_page=100&page=2>; rel="next"'),
        },
        json: async () => ({
          check_runs: secondPage
            ? [{ conclusion: 'success', details_url: 'https://github.com/owner/repo/actions/runs/2', name: 'second page', status: 'completed' }]
            : [],
        }),
        ok: true,
        status: 200,
      } as unknown as Response
    }
    const json = currentRequest === 1 || currentRequest === 2 ? [] : { head: { sha: 'head-sha' } }
    return { json: async () => json, ok: true, status: 200 } as unknown as Response
  }
  const data = await fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)
  expect(requestIndex).toBe(5)
  expect(data.checks?.map((check) => check.name)).toStrictEqual(['second page'])
})

test('fetchPullRequest reports github error message', async () => {
  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7', createNotFoundFetch)).rejects.toMatchObject({
    code: 'E_GITHUB_REQUEST_FAILED',
    message: 'Not Found',
  })
})

test('fetchPullRequest reports a network error with a code', async () => {
  const fetchFn = jest.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'))

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)).rejects.toMatchObject({
    code: 'E_GITHUB_REQUEST_FAILED',
    message: 'Failed to fetch',
  })
})

test('fetchPullRequestFileDiff extracts the requested file from the pull request diff', async () => {
  const { calls, fetchFn } = createDiffFetch()

  await expect(fetchPullRequestFileDiff('https://github.com/owner/repo/pull/7', 'src/large.ts', fetchFn)).resolves.toBe('@@ -1 +1 @@\n-old\n+new')
  expect(calls).toStrictEqual([
    [
      'https://api.github.com/repos/owner/repo/pulls/7',
      {
        headers: {
          Accept: 'application/vnd.github.diff',
        },
      },
    ],
  ])
})

test('fetchPullRequestFileDiff returns undefined for binary or unavailable files', async () => {
  await expect(fetchPullRequestFileDiff('https://github.com/owner/repo/pull/7', 'image.png', createBinaryDiffFetch)).resolves.toBeUndefined()
})

test('fetchPullRequest returns mock data without fetching', async () => {
  const data = {
    baseBranch: 'main',
    commits: [],
    description: 'description',
    files: [],
    headBranch: 'feature',
    title: 'Add feature',
  }
  const calls: unknown[] = []
  const fetchFn = async (): Promise<Response> => {
    calls.push('fetch')
    throw new Error('unexpected fetch')
  }
  setPullRequestData('https://github.com/owner/repo/pull/7', data)

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)).resolves.toStrictEqual(data)
  expect(calls).toStrictEqual([])
})

test('fetchPullRequest throws mock error without fetching', async () => {
  const calls: unknown[] = []
  const fetchFn = async (): Promise<Response> => {
    calls.push('fetch')
    throw new Error('unexpected fetch')
  }
  setPullRequestError('https://github.com/owner/repo/pull/7', 'Not Found')

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7', fetchFn)).rejects.toMatchObject({
    code: 'E_GITHUB_REQUEST_FAILED',
    message: 'Not Found',
  })
  expect(calls).toStrictEqual([])
})

test('fetchPullRequest validates deterministic raw commit data', async () => {
  setPullRequestResponse('https://github.com/owner/repo/pull/7', {}, { commits: [] }, [])

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7')).rejects.toMatchObject({
    code: 'E_GITHUB_INVALID_COMMIT_DATA',
    message: 'GitHub returned an invalid pull request commit list.',
  })
})

test('fetchPullRequest validates deterministic raw file data', async () => {
  setPullRequestResponse('https://github.com/owner/repo/pull/7', {}, [], { files: [] })

  await expect(fetchPullRequest('https://github.com/owner/repo/pull/7')).rejects.toMatchObject({
    code: 'E_GITHUB_INVALID_FILE_DATA',
    message: 'GitHub returned an invalid pull request file list.',
  })
})
