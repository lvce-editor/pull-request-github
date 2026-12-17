/* eslint-disable e2e/no-direct-click */

import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'pull-requests-github.closed-pull-requests'

export const test: Test = async ({ Command, expect, FileSystem, Locator }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(`${tmpDir}/.git`)
  await FileSystem.writeFile(`${tmpDir}/.git/config`, '[remote "origin"]\n  url = https://github.com/lvce-editor/pull-request-github.git\n')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.executeExtensionCommand('PullRequestsGithub.clearPullRequestData')
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'closed', [
    {
      baseBranch: 'main',
      description: 'A completed pull request.',
      headBranch: 'feature/completed',
      number: 201,
      title: 'Completed pull request',
      url: 'https://github.com/lvce-editor/pull-request-github/pull/201',
    },
    {
      baseBranch: 'main',
      description: 'An abandoned draft pull request.',
      draft: true,
      headBranch: 'feature/abandoned-draft',
      number: 202,
      title: 'Abandoned draft pull request',
      url: 'https://github.com/lvce-editor/pull-request-github/pull/202',
    },
  ])
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'open', [])
  await Command.executeExtensionCommand('PullRequestsGithub.show')

  const closedTab = Locator('button[name="showClosedPullRequests"]')
  await closedTab.click()

  await expect(closedTab).toHaveAttribute('aria-selected', 'true')
  const title = Locator('.PullRequestListItemTitle', { hasText: 'Completed pull request' })
  await expect(title).toBeVisible()
  const draftTitle = Locator('.PullRequestListItemTitle', { hasText: 'Draft: Abandoned draft pull request' })
  await expect(draftTitle).toBeVisible()
  const closedIcons = Locator('.PullRequestStateClosed')
  await expect(closedIcons).toHaveCount(2)
  const draftIcons = Locator('.PullRequestStateDraft')
  await expect(draftIcons).toHaveCount(0)
}
