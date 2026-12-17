/* eslint-disable e2e/no-direct-click */
import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'pull-requests-github.create-success'
export const test: Test = async ({ ColorTheme, Command, expect, FileSystem, Locator }) => {
  const defaults = {
    baseBranch: 'main',
    headBranch: 'feature/create',
    remoteUrl: 'https://github.com/lvce-editor/pull-request-github.git',
    title: 'feature: create pull requests',
  }
  const created = { number: 42, url: 'https://github.com/lvce-editor/pull-request-github/pull/42' }

  const assertRequests = async (expected: unknown): Promise<void> => {
    const actual = await Command.executeExtensionCommand('PullRequestsGithub.getCreateRequests')
    const keys = ['path', 'body', 'repository', 'base', 'head', 'title', 'description', 'number']
    if (JSON.stringify(actual, keys) !== JSON.stringify(expected, keys)) throw new Error(`Unexpected requests: ${JSON.stringify(actual)}`)
  }
  const fixture = { defaults, responses: [{ body: created }, { body: { autoMerge: true } }] }
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(`${tmpDir}/.git`)
  await FileSystem.writeFile(`${tmpDir}/.git/config`, '[remote "origin"]\n url = https://github.com/lvce-editor/pull-request-github.git\n')
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await ColorTheme.setColorTheme('cobalt2')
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
  const element1 = Locator('input[name="base"]')
  await expect(element1).toHaveValue('main')
  const element2 = Locator('input[name="head"]')
  await expect(element2).toHaveValue('feature/create')
  const element3 = Locator('input[name="title"]')
  await expect(element3).toHaveValue(defaults.title)
  const element4 = Locator('textarea[name="description"]')
  await expect(element4).toHaveValue('')
  await expect(element4).toHaveCSS('flex-grow', '1')
  await expect(element4).toHaveCSS('min-height', '0px')
  const submitButton = Locator('button[name="submitCreatePullRequest"]')
  const cancelButton = Locator('button[name="cancelCreatePullRequest"]')
  await expect(submitButton).toHaveCSS('background-color', 'rgb(0, 136, 255)')
  await expect(submitButton).toHaveCSS('color', 'rgb(197, 197, 197)')
  await expect(cancelButton).toHaveCSS('background-color', 'rgb(25, 53, 73)')
  await Locator('button[name="submitCreatePullRequest"]').click()
  await expect(submitButton).toHaveCSS('opacity', '0.6')
  const overviewTitle = Locator('button[name="openPullRequest:42"] .PullRequestListItemTitle')
  const createView = Locator('.PullRequestCreateView')
  await expect(overviewTitle).toContainText('feature: create pull requests')
  await expect(createView).toBeHidden()
  await assertRequests([
    {
      body: { base: 'main', description: '', head: 'feature/create', repository: 'lvce-editor/pull-request-github', title: defaults.title },
      path: '',
    },
    { body: { number: 42, repository: 'lvce-editor/pull-request-github' }, path: '/auto-merge' },
  ])
}
