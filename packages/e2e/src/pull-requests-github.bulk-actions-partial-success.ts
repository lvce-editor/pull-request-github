/* eslint-disable e2e/no-direct-click */
import type { Test } from '@lvce-editor/test-with-playwright'

const getPullRequest = (
  number: number,
  nodeId: string,
): {
  readonly author: string
  readonly baseBranch: string
  readonly comments: number
  readonly description: string
  readonly draft: boolean
  readonly headBranch: string
  readonly labels: readonly { readonly color: string; readonly name: string }[]
  readonly nodeId: string
  readonly number: number
  readonly title: string
  readonly updatedAt: string
  readonly url: string
} => ({
  author: 'alice',
  baseBranch: 'main',
  comments: 0,
  description: '',
  draft: false,
  headBranch: `feature/${number}`,
  labels: [],
  nodeId,
  number,
  title: `feature: ${number}`,
  updatedAt: '2026-09-28T10:00:00Z',
  url: `https://github.com/lvce-editor/pull-request-github/pull/${number}`,
})

export const name = 'pull-requests-github.bulk-actions-partial-success'
export const test: Test = async ({ Command, expect, FileSystem, Locator }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(`${tmpDir}/.git`)
  await FileSystem.writeFile(`${tmpDir}/.git/config`, '[remote "origin"]\n url = https://github.com/lvce-editor/pull-request-github.git\n')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.executeExtensionCommand('PullRequestsGithub.clearPullRequestData')
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'open', [
    getPullRequest(41, 'PR_node_41'),
    getPullRequest(42, 'PR_node_42'),
  ])
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'closed', [])
  await Command.executeExtensionCommand('PullRequestsGithub.setCreationFixture', {
    defaults: { baseBranch: 'main', headBranch: 'feature', remoteUrl: 'https://github.com/lvce-editor/pull-request-github.git', title: '' },
    responses: [{ status: 200 }, { body: { error: 'Repository admin access required' }, status: 403 }],
  })
  await Command.executeExtensionCommand('PullRequestsGithub.show')
  const firstCheckbox = Locator('.PullRequestCheckbox[name="togglePullRequest:41"]')
  await expect(firstCheckbox).toBeVisible()
  await Locator('.PullRequestCheckbox[name="togglePullRequest:41"]').click()
  const selectAll = Locator('.PullRequestSelectAllCheckbox')
  await expect(selectAll).toHaveAttribute('aria-checked', 'mixed')
  const selectedRow = Locator('.PullRequestListItemSelected')
  await expect(selectedRow).toBeVisible()
  const pullRequestTabs = Locator('.PullRequestTabs')
  await expect(pullRequestTabs).toBeHidden()
  await Locator('.PullRequestCheckbox[name="togglePullRequest:42"]').click()
  await expect(selectAll).toHaveAttribute('aria-checked', 'true')
  const selectionCount = Locator('.PullRequestSelectionCount')
  await expect(selectionCount).toHaveText('2 selected')
  const actionMenu = Locator('button[name="togglePullRequestActionMenu"]')
  await expect(actionMenu).toBeVisible()
  await actionMenu.click()
  const actionMenuItems = Locator('.PullRequestActionMenu')
  await expect(actionMenuItems).toBeVisible()
  const archiveAction = Locator('button[name="bulkPullRequest:archive"]')
  await expect(archiveAction).toBeVisible()
  await archiveAction.click()
  const alert = Locator('[role="alert"]')
  const archivedPullRequest = Locator('button[name="openPullRequest:41"]')
  const remainingPullRequest = Locator('button[name="openPullRequest:42"]')
  await expect(alert).toContainText('#42: Repository admin access required')
  await expect(archivedPullRequest).toBeHidden()
  await expect(remainingPullRequest).toBeVisible()
  const requests = (await Command.executeExtensionCommand('PullRequestsGithub.getCreateRequests')) as readonly {
    readonly path: string
    readonly body: { readonly pullRequestId: string }
  }[]
  if (
    requests.map(({ body, path }) => `${path}:${body.pullRequestId}`).join(',') !==
    '/pull-requests/PR_node_41/archive:PR_node_41,/pull-requests/PR_node_42/archive:PR_node_42'
  ) {
    throw new Error(`Unexpected bulk action requests: ${JSON.stringify(requests)}`)
  }
}
