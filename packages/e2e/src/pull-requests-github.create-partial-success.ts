/* eslint-disable e2e/no-direct-click */
import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'pull-requests-github.create-partial-success'
export const test: Test = async ({ Command, expect, FileSystem, Locator }) => {
  const defaults = {
    baseBranch: 'main',
    headBranch: 'feature/create',
    remoteUrl: 'https://github.com/lvce-editor/pull-request-github.git',
    title: 'feature: create pull requests',
  }
  const created = { number: 42, url: 'https://github.com/lvce-editor/pull-request-github/pull/42' }

  const fixture = {
    defaults,
    responses: [{ body: created }, { body: { error: 'Auto-merge is disabled' }, status: 422 }, { body: { autoMerge: true } }],
  }
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(`${tmpDir}/.git`)
  await FileSystem.writeFile(`${tmpDir}/.git/config`, '[remote "origin"]\n url = https://github.com/lvce-editor/pull-request-github.git\n')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.executeExtensionCommand('PullRequestsGithub.clearPullRequestData')
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'open', [
    {
      author: 'mira.k',
      baseBranch: 'main',
      comments: 0,
      description: '',
      draft: false,
      headBranch: 'feature/create',
      labels: [],
      number: 42,
      title: defaults.title,
      updatedAt: '2026-01-10T12:00:00.000Z',
      url: created.url,
    },
  ])
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'closed', [])
  await Command.executeExtensionCommand('PullRequestsGithub.setCreationFixture', fixture)
  await Command.executeExtensionCommand('PullRequestsGithub.show')
  await Locator('button[name="createPullRequest"]').click()
  const titleInput = Locator('input[name="title"]')
  await expect(titleInput).toBeVisible()
  await Locator('button[name="submitCreatePullRequest"]').click()
  const element1 = Locator('.PullRequestCreateView [role="alert"]')
  await expect(element1).toContainText('Pull request created, but auto-squash failed')
  const element2 = Locator('.PullRequestCreatedLink')
  await expect(element2).toBeVisible()
  const element3 = Locator('button[name="submitCreatePullRequest"]')
  await expect(element3).toHaveText('Retry Auto-Squash')
  await Locator('button[name="submitCreatePullRequest"]').click()
  const overviewTitle = Locator('button[name="openPullRequest:42"] .PullRequestListItemTitle')
  const createView = Locator('.PullRequestCreateView')
  await expect(overviewTitle).toContainText('feature: create pull requests')
  await expect(createView).toBeHidden()
  const calls = (await Command.executeExtensionCommand('PullRequestsGithub.getCreateRequests')) as readonly { readonly path: string }[]
  if (calls.map((call) => call.path).join(',') !== ',/auto-merge,/auto-merge') throw new Error('Retried PR creation')
}
