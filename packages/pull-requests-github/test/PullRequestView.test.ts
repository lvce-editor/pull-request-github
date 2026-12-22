import type { GitHubRepository, PullRequestData, PullRequestFilter, PullRequestListItem, PullRequestPage } from '@lvce-editor/pull-request-shared'
import { afterEach, expect, jest, test } from '@jest/globals'
import { WhenExpression } from '@lvce-editor/constants'
import { RendererWorker } from '@lvce-editor/rpc-registry'
import { text, type VirtualDomNode } from '@lvce-editor/virtual-dom-worker'
import { dependencies as creationDependencies } from '../src/parts/CreatePullRequestDependencies/CreatePullRequestDependencies.ts'
import { create, openActiveInstance, refreshActiveInstance } from '../src/parts/PullRequestView/PullRequestView.ts'

const repository: GitHubRepository = {
  name: 'repo',
  owner: 'owner',
}

const pullRequest: PullRequestListItem = {
  author: 'mira.k',
  baseBranch: 'main',
  comments: 12,
  description: 'description',
  draft: false,
  headBranch: 'feature',
  labels: [{ color: '1d76db', name: 'feature' }],
  nodeId: 'PR_node_42',
  number: 42,
  title: 'Add feature',
  updatedAt: '2026-08-18T10:00:00.000Z',
  url: 'https://github.com/owner/repo/pull/42',
}

const pullRequestDetail: PullRequestData = {
  baseBranch: pullRequest.baseBranch,
  commits: [
    {
      author: 'test-user',
      message: 'Add detail tabs',
      sha: '1234567890abcdef',
    },
  ],
  description: pullRequest.description,
  files: [
    {
      additions: 2,
      deletions: 1,
      filename: 'src/detail.ts',
      patch: '@@ -1 +1 @@\n-old\n+new',
      status: 'modified',
    },
  ],
  headBranch: pullRequest.headBranch,
  title: pullRequest.title,
}

type PullRequestAction = 'archive' | 'close' | 'unarchive'

interface Dependencies {
  readonly convertMarkdown: (markdown: string) => Promise<readonly VirtualDomNode[]>
  readonly fetchPullRequest: (url: string) => Promise<PullRequestData>
  readonly fetchPullRequestFileDiff: (url: string, filename: string) => Promise<string | undefined>
  readonly fetchPullRequestPage: (repository: GitHubRepository, filter: PullRequestFilter, page: number) => Promise<PullRequestPage>
  readonly fetchPullRequests: (repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>
  readonly getRepository: () => Promise<GitHubRepository>
  readonly getToken: () => Promise<string>
  readonly mutatePullRequest: (token: string, action: PullRequestAction, pullRequestId: string) => Promise<void>
  readonly openExternal: (url: string) => Promise<void>
}

const createDependencies = (overrides: Readonly<Partial<Dependencies>> = {}): Dependencies => {
  const dependencies = {
    convertMarkdown: jest.fn<(markdown: string) => Promise<readonly VirtualDomNode[]>>().mockImplementation(async (markdown) => [text(markdown)]),
    fetchPullRequest: jest.fn<(url: string) => Promise<PullRequestData>>().mockResolvedValue(pullRequestDetail),
    fetchPullRequestFileDiff: jest.fn<(url: string, filename: string) => Promise<string | undefined>>().mockResolvedValue(undefined),
    fetchPullRequests: jest
      .fn<(repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>>()
      .mockResolvedValue([pullRequest]),
    getRepository: jest.fn<() => Promise<GitHubRepository>>().mockResolvedValue(repository),
    getToken: jest.fn<() => Promise<string>>().mockResolvedValue('token'),
    mutatePullRequest: jest
      .fn<(token: string, action: 'archive' | 'close' | 'unarchive', pullRequestId: string) => Promise<void>>()
      .mockResolvedValue(),
    openExternal: jest.fn<(url: string) => Promise<void>>().mockResolvedValue(),
    ...overrides,
  }
  return {
    ...dependencies,
    fetchPullRequestPage:
      overrides.fetchPullRequestPage ||
      (async (repository, filter, page): Promise<PullRequestPage> => {
        const items = await dependencies.fetchPullRequests(repository, filter)
        return { items: items.slice((page - 1) * 30, page * 30), total: items.length }
      }),
  }
}

test('opens the selected check log through the Simple Browser command', async () => {
  const openExternal = jest.fn<(url: string) => Promise<void>>().mockResolvedValue()
  const dependencies = createDependencies({
    fetchPullRequest: async () => ({
      ...pullRequestDetail,
      checks: [{ conclusion: 'failure', detailsUrl: 'https://github.com/owner/repo/actions/runs/123', name: 'windows', status: 'completed' }],
      checksStatus: 'loaded',
    }),
    openExternal,
  })
  const view = await create(undefined, dependencies)
  await view.handleEvent({ name: 'openPullRequest:42', type: 'click' })
  await view.handleEvent({ name: 'openPullRequestCheck:0', type: 'click' })
  expect(openExternal).toHaveBeenCalledWith('https://github.com/owner/repo/actions/runs/123')
  view.dispose()
})

test('does not open non-GitHub check log URLs', async () => {
  const openExternal = jest.fn<(url: string) => Promise<void>>().mockResolvedValue()
  const dependencies = createDependencies({
    fetchPullRequest: async () => ({
      ...pullRequestDetail,
      checks: [{ conclusion: 'success', detailsUrl: 'https://example.com/log', name: 'check', status: 'completed' }],
      checksStatus: 'loaded',
    }),
    openExternal,
  })
  const view = await create(undefined, dependencies)
  await view.handleEvent({ name: 'openPullRequest:42', type: 'click' })
  await view.handleEvent({ name: 'openPullRequestCheck:0', type: 'click' })
  expect(openExternal).not.toHaveBeenCalled()
  view.dispose()
})

afterEach(() => {
  jest.restoreAllMocks()
})

test('loads open and closed pull requests from the current repository on create', async () => {
  const dependencies = createDependencies()
  const view = await create(undefined, dependencies)

  expect(dependencies.getRepository).toHaveBeenCalledTimes(1)
  expect(dependencies.fetchPullRequests).toHaveBeenCalledWith(repository, 'open')
  expect(dependencies.fetchPullRequests).toHaveBeenCalledWith(repository, 'closed')
  expect(view.render().some((node) => node.text === 'owner / repo')).toBe(true)
  expect(view.render().some((node) => node.text === 'Add feature')).toBe(true)
  expect(view.saveState()).toStrictEqual({ filter: 'open' })
  view.dispose()
})

test('component state exposes and applies the live view state', async () => {
  const view = await create(undefined, createDependencies())
  const state = view.getComponentState()
  const { repository: currentRepository, status } = state

  expect(status).toBe('ready')
  expect(currentRepository).toStrictEqual(repository)

  const updatedState = {
    ...state,
    filter: 'closed',
    query: 'updated query',
  } as const
  view.setComponentState(updatedState)

  expect(view.getComponentState()).toBe(updatedState)
  expect(view.render().some((node) => node.value === 'updated query')).toBe(true)
  view.dispose()
})

test('keeps the active pull request list when the background count request fails', async () => {
  const fetchPullRequests = jest
    .fn<(repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>>()
    .mockImplementation(async (currentRepository, filter) => {
      expect(currentRepository).toStrictEqual(repository)
      if (filter === 'closed') {
        throw new Error('Failed to load the closed pull request count')
      }
      return [pullRequest]
    })
  const view = await create(undefined, createDependencies({ fetchPullRequests }))

  expect(view.render().some((node) => node.text === 'Add feature')).toBe(true)
  expect(view.render().some((node) => node.text === 'Failed to load the closed pull request count')).toBe(false)
  view.dispose()
})

test('switches between open and closed pull requests', async () => {
  const dependencies = createDependencies()
  const view = await create(undefined, dependencies)
  await view.handleEvent({
    name: 'showClosedPullRequests',
    type: 'click',
  })

  expect(dependencies.fetchPullRequests).toHaveBeenCalledTimes(2)
  expect(view.saveState()).toStrictEqual({ filter: 'closed' })
  view.dispose()
})

test('moves keyboard focus context to the pull request form', async () => {
  using mockRpc = RendererWorker.registerMockRpc({
    'Focus.setFocus': () => {},
  })
  const view = await create(undefined, createDependencies())

  await view.handleEvent({
    name: 'base',
    type: 'focus',
  })

  expect(view.getContext()).toStrictEqual({
    'github.pullRequests.createFocus': true,
    'github.pullRequests.createFocus.base': true,
  })
  expect(mockRpc.invocations).toStrictEqual([])

  await view.handleEvent({
    name: 'base',
    type: 'click',
  })

  expect(mockRpc.invocations).toContainEqual(['Focus.setFocus', WhenExpression.FocusViewletList])

  const oldContext = view.getContext()
  await view.focusNextCreateControl()
  const newContext = view.getContext()
  expect(newContext).toStrictEqual({
    'github.pullRequests.createFocus': true,
    'github.pullRequests.createFocus.head': true,
  })
  expect(view.renderFocus(oldContext, newContext)).toBe('[name="head"]')
  view.dispose()
})

test('opens a pull request detail and returns to the list', async () => {
  const dependencies = createDependencies()
  const view = await create(undefined, dependencies)
  await view.handleEvent({
    name: 'openPullRequest:42',
    type: 'click',
  })

  expect(view.render().some((node) => node.text === 'Back to list')).toBe(true)
  expect(view.render().some((node) => node.text === 'mira.k')).toBe(true)
  expect(view.render().some((node) => node.text === 'feature')).toBe(true)
  expect(view.render().some((node) => node.text === '12 comments')).toBe(true)
  expect(dependencies.fetchPullRequest).toHaveBeenCalledWith('https://github.com/owner/repo/pull/42')
  expect(view.render().some((node) => node.text === 'description')).toBe(true)

  await view.handleEvent({
    name: 'showPullRequestList',
    type: 'click',
  })

  expect(view.render().some((node) => node.name === 'openPullRequest:42')).toBe(true)
  view.dispose()
})

test('switches between overview, commits, and changes in pull request detail', async () => {
  const view = await create(undefined, createDependencies())
  await view.handleEvent({
    name: 'openPullRequest:42',
    type: 'click',
  })

  expect(view.render().some((node) => node.name === 'showPullRequestOverview' && node.ariaSelected === true)).toBe(true)
  expect(view.render().some((node) => node.text === 'description')).toBe(true)

  await view.handleEvent({
    name: 'showPullRequestCommits',
    type: 'click',
  })

  expect(view.render().some((node) => node.name === 'showPullRequestCommits' && node.ariaSelected === true)).toBe(true)
  expect(view.render().some((node) => node.text === 'Add detail tabs')).toBe(true)

  await view.handleEvent({
    name: 'showPullRequestChanges',
    type: 'click',
  })

  expect(view.render().some((node) => node.name === 'showPullRequestChanges' && node.ariaSelected === true)).toBe(true)
  expect(view.render().some((node) => node.text === 'src/detail.ts')).toBe(true)
  view.dispose()
})

test('loads a hidden file diff on demand and does not reload it', async () => {
  const fetchPullRequestFileDiff = jest
    .fn<(url: string, filename: string) => Promise<string | undefined>>()
    .mockResolvedValue('@@ -1 +1 @@\n-old\n+new')
  const fetchPullRequest = jest.fn<(url: string) => Promise<PullRequestData>>().mockResolvedValue({
    ...pullRequestDetail,
    files: [{ ...pullRequestDetail.files[0], patch: '' }],
  })
  const view = await create(undefined, createDependencies({ fetchPullRequest, fetchPullRequestFileDiff }))

  await view.handleEvent({ name: 'openPullRequest:42', type: 'click' })
  await view.handleEvent({ name: 'showPullRequestChanges', type: 'click' })

  expect(view.render().some((node) => node.text === 'Large or generated diffs are hidden by default.')).toBe(true)
  expect(view.render().some((node) => node.name === 'showPullRequestDiff:0')).toBe(true)

  await view.handleEvent({ name: 'showPullRequestDiff:0', type: 'click' })
  await view.handleEvent({ name: 'showPullRequestDiff:0', type: 'click' })

  expect(fetchPullRequestFileDiff).toHaveBeenCalledTimes(1)
  expect(fetchPullRequestFileDiff).toHaveBeenCalledWith('https://github.com/owner/repo/pull/42', 'src/detail.ts')
  expect(view.render().some((node) => node.text === '+new')).toBe(true)
  view.dispose()
})

test('allows retrying a failed hidden file diff', async () => {
  const fetchPullRequestFileDiff = jest
    .fn<(url: string, filename: string) => Promise<string | undefined>>()
    .mockRejectedValueOnce(new Error('network error'))
    .mockResolvedValueOnce('@@ -1 +1 @@\n-old\n+new')
  const fetchPullRequest = jest.fn<(url: string) => Promise<PullRequestData>>().mockResolvedValue({
    ...pullRequestDetail,
    files: [{ ...pullRequestDetail.files[0], patch: '' }],
  })
  const view = await create(undefined, createDependencies({ fetchPullRequest, fetchPullRequestFileDiff }))

  await view.handleEvent({ name: 'openPullRequest:42', type: 'click' })
  await view.handleEvent({ name: 'showPullRequestChanges', type: 'click' })
  await view.handleEvent({ name: 'showPullRequestDiff:0', type: 'click' })

  expect(view.render().some((node) => node.text === 'Unable to load the diff.')).toBe(true)
  expect(view.render().some((node) => node.text === 'Try again')).toBe(true)

  await view.handleEvent({ name: 'showPullRequestDiff:0', type: 'click' })
  expect(view.render().some((node) => node.text === '+new')).toBe(true)
  expect(fetchPullRequestFileDiff).toHaveBeenCalledTimes(2)
  view.dispose()
})

test('renders a friendly message for a non-GitHub repository', async () => {
  const dependencies = createDependencies({
    getRepository: jest.fn<() => Promise<GitHubRepository>>().mockRejectedValue(new Error('The current repository remote is not hosted on GitHub.')),
  })
  const view = await create(undefined, dependencies)

  expect(view.render().some((node) => node.text === 'The current repository remote is not hosted on GitHub.')).toBe(true)
  view.dispose()
})

test('refresh reloads the current repository list', async () => {
  const requestRerender = jest.fn<() => Promise<void>>().mockResolvedValue()
  const dependencies = createDependencies()
  const view = await create({ requestRerender }, dependencies)
  requestRerender.mockClear()

  await refreshActiveInstance()

  expect(dependencies.getRepository).toHaveBeenCalledTimes(2)
  expect(dependencies.fetchPullRequests).toHaveBeenCalledTimes(4)
  expect(requestRerender).toHaveBeenCalled()
  view.dispose()
})

test('filters pull requests using visible list metadata', async () => {
  const view = await create(undefined, createDependencies())

  view.handlePullRequestFilterInput('mira.k')

  expect(view.render().some((node) => node.text === 'Add feature')).toBe(true)

  view.handlePullRequestFilterInput('not-found')

  expect(view.render().some((node) => node.text === 'No pull requests match “not-found”.')).toBe(true)
  view.dispose()
})

test('selects pull requests and updates their status after a successful bulk action', async () => {
  const dependencies = createDependencies()
  const view = await create(undefined, dependencies)
  view.handlePullRequestSelection('togglePullRequest:42', true)
  await view.handleEvent({ name: 'togglePullRequestActionMenu', type: 'click' })
  expect(view.render().some((node) => node.text === 'Archived')).toBe(true)
  await view.handleEvent({ name: 'bulkPullRequest:close', type: 'click' })

  expect(dependencies.getToken).toHaveBeenCalledTimes(1)
  expect(dependencies.mutatePullRequest).toHaveBeenCalledWith('token', 'close', 'PR_node_42')
  expect(view.getComponentState().openPullRequests).toStrictEqual([])
  expect(view.getComponentState().closedPullRequests).toStrictEqual([pullRequest])
  expect(view.getComponentState().selectedPullRequestNumbers).toStrictEqual([])
  view.dispose()
})

test('preserves failed items for retry after mixed bulk results', async () => {
  const secondPullRequest: PullRequestListItem = { ...pullRequest, nodeId: 'PR_node_43', number: 43, title: 'Second pull request' }
  const fetchPullRequests = jest
    .fn<(repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>>()
    .mockImplementation(async (_repository, filter) => (filter === 'open' ? [pullRequest, secondPullRequest] : []))
  const mutatePullRequest = jest
    .fn<(token: string, action: 'archive' | 'close' | 'unarchive', pullRequestId: string) => Promise<void>>()
    .mockResolvedValueOnce()
    .mockRejectedValueOnce(new Error('Permission denied'))
  const view = await create(undefined, createDependencies({ fetchPullRequests, mutatePullRequest }))
  view.handlePullRequestSelection('toggleAllPullRequests', true)
  await view.handleEvent({ name: 'bulkPullRequest:archive', type: 'click' })

  expect(view.getComponentState().openPullRequests).toStrictEqual([secondPullRequest])
  expect(view.getComponentState().closedPullRequests).toStrictEqual([{ ...pullRequest, isArchived: true }])
  expect(view.getComponentState().selectedPullRequestNumbers).toStrictEqual([43])
  expect(view.render().some((node) => node.text === '#43: Permission denied')).toBe(true)
  view.dispose()
})

test('sets archive state to false after unarchive', async () => {
  const archivedPullRequest: PullRequestListItem = { ...pullRequest, isArchived: true }
  const fetchPullRequests = jest
    .fn<(repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>>()
    .mockImplementation(async (_repository, filter) => (filter === 'closed' ? [archivedPullRequest] : []))
  const dependencies = createDependencies({ fetchPullRequests })
  const view = await create(undefined, dependencies)
  view.handlePullRequestSelection('togglePullRequest:42', true)

  await view.handleEvent({ name: 'bulkPullRequest:unarchive', type: 'click' })

  expect(dependencies.mutatePullRequest).toHaveBeenCalledWith('token', 'unarchive', 'PR_node_42')
  expect(view.getComponentState().closedPullRequests).toStrictEqual([{ ...pullRequest, isArchived: false }])
  view.dispose()
})

test('openOnGitHub opens the selected pull request url', async () => {
  const open = jest.fn<(url: string) => Promise<void>>().mockResolvedValue()
  const view = await create(undefined, createDependencies())
  await view.handleEvent({
    name: 'openPullRequest:42',
    type: 'click',
  })

  await openActiveInstance(open)

  expect(open).toHaveBeenCalledWith('https://github.com/owner/repo/pull/42')
  view.dispose()
})

test('navigates pages, clears selection, and resets to page one on tab change', async () => {
  const fetchPullRequestPage = jest.fn<Dependencies['fetchPullRequestPage']>().mockImplementation(async (_repository, filter, page) => ({
    items: [{ ...pullRequest, number: (page - 1) * 30 + 1 }],
    total: filter === 'open' ? 121 : 61,
  }))
  const view = await create(undefined, createDependencies({ fetchPullRequestPage }))
  expect(view.getComponentState()).toMatchObject({ closedCount: 61, openCount: 121, page: 1 })
  view.handlePullRequestSelection('toggleAllPullRequests', true)
  await view.handlePullRequestClick('pullRequestPage:3')
  expect(fetchPullRequestPage).toHaveBeenCalledWith(repository, 'open', 3)
  expect(view.getComponentState()).toMatchObject({ page: 3, pullRequests: [{ number: 61 }], selectedPullRequestNumbers: [] })
  await view.handlePullRequestClick('pullRequestPage:6')
  expect(view.getComponentState().page).toBe(3)
  await view.handlePullRequestClick('showClosedPullRequests')
  expect(view.getComponentState()).toMatchObject({ filter: 'closed', page: 1, pullRequests: [{ number: 1 }] })
  view.dispose()
})

test('clamps the requested page when the repository shrinks', async () => {
  const fetchPullRequestPage = jest.fn<Dependencies['fetchPullRequestPage']>().mockResolvedValue({ items: [pullRequest], total: 121 })
  const view = await create(undefined, createDependencies({ fetchPullRequestPage }))
  fetchPullRequestPage.mockResolvedValue({ items: [], total: 0 })
  await view.handlePullRequestClick('pullRequestPage:5')
  expect(view.getComponentState()).toMatchObject({ openCount: 0, page: 1, pullRequests: [], status: 'ready' })
  view.dispose()
})

test('ignores an older page response after a newer tab request completes', async () => {
  const deferred = Promise.withResolvers<PullRequestPage>()
  const fetchPullRequestPage = jest.fn<Dependencies['fetchPullRequestPage']>().mockImplementation(async (_repository, filter, page) => {
    if (page === 2) return deferred.promise
    return { items: [pullRequest], total: filter === 'open' ? 121 : 61 }
  })
  const view = await create(undefined, createDependencies({ fetchPullRequestPage }))
  const pending = view.handlePullRequestClick('pullRequestPage:2')
  await Promise.resolve()
  await view.handlePullRequestClick('showClosedPullRequests')
  deferred.resolve({ items: [], total: 121 })
  await pending
  expect(view.getComponentState()).toMatchObject({ filter: 'closed', page: 1, pullRequests: [pullRequest], status: 'ready' })
  view.dispose()
})

test('page failures show an error and can be retried by refresh', async () => {
  const fetchPullRequestPage = jest.fn<Dependencies['fetchPullRequestPage']>().mockResolvedValue({ items: [pullRequest], total: 121 })
  const view = await create(undefined, createDependencies({ fetchPullRequestPage }))
  fetchPullRequestPage.mockRejectedValue(new Error('Rate limit exceeded'))
  await view.handlePullRequestClick('pullRequestPage:2')
  expect(view.getComponentState()).toMatchObject({ error: 'Rate limit exceeded', status: 'error' })
  fetchPullRequestPage.mockResolvedValue({ items: [pullRequest], total: 121 })
  await view.refresh()
  expect(view.getComponentState()).toMatchObject({ page: 1, status: 'ready' })
  view.dispose()
})

test('creates a pull request with auto-squash while the workbench queues rerenders behind the click', async () => {
  const createResponse = Promise.withResolvers<Readonly<Record<string, unknown>>>()
  const overviewRendered = Promise.withResolvers<void>()
  const request = jest.spyOn(creationDependencies, 'request').mockReturnValueOnce(createResponse.promise).mockResolvedValueOnce({ autoMerge: true })
  jest.spyOn(creationDependencies, 'getDefaults').mockResolvedValue({
    baseBranch: 'main',
    headBranch: 'feature',
    remoteUrl: 'https://github.com/owner/repo.git',
    title: 'Add feature',
  })
  jest.spyOn(creationDependencies, 'getToken').mockResolvedValue('token')
  const fetchPullRequests = jest
    .fn<(repository: GitHubRepository, filter: PullRequestFilter) => Promise<readonly PullRequestListItem[]>>()
    .mockResolvedValue([pullRequest])
  const dependencies = createDependencies({ fetchPullRequests })
  // The workbench serializes extension view commands: a rerender requested during a click only runs after the click finishes.
  const requestRerender = jest.fn<() => Promise<void>>().mockImplementation(() => {
    if (fetchPullRequests.mock.calls.length === 4) overviewRendered.resolve()
    return new Promise<void>(() => {})
  })
  const view = await create({ requestRerender }, dependencies)
  const getText = (): string =>
    view
      .render()
      .map((node) => node.text || '')
      .join(' ')

  await view.handlePullRequestClick('createPullRequest')
  expect(view.render().find((node) => node.name === 'title')?.value).toBe('Add feature')

  await view.handlePullRequestClick('submitCreatePullRequest')
  expect(getText()).toContain('Creating pull request and enabling auto-squash…')
  expect(view.render().find((node) => node.name === 'submitCreatePullRequest')?.disabled).toBe(true)

  createResponse.resolve({ number: 42, url: 'https://github.com/owner/repo/pull/42' })
  await overviewRendered.promise

  expect(request.mock.calls).toStrictEqual([
    ['token', '', { base: 'main', description: '', head: 'feature', repository: 'owner/repo', title: 'Add feature' }],
    ['token', '/auto-merge', { number: 42, repository: 'owner/repo' }],
  ])
  expect(dependencies.getRepository).toHaveBeenCalledTimes(2)
  expect(view.render().some((node) => node.name === 'openPullRequest:42')).toBe(true)
  expect(view.render().every((node) => !node.className?.includes('PullRequestCreateView'))).toBe(true)
  view.dispose()
})
