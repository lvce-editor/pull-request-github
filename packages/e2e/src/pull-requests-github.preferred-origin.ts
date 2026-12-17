import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'pull-requests-github.preferred-origin'

export const test: Test = async ({ Command, expect, FileSystem, Locator }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(`${tmpDir}/.git`)
  await FileSystem.writeFile(
    `${tmpDir}/.git/config`,
    `[remote "upstream"]
  url = https://github.com/example/upstream.git
[remote "origin"]
  url = https://github.com/lvce-editor/pull-request-github.git
`,
  )
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.executeExtensionCommand('PullRequestsGithub.clearPullRequestData')
  await Command.executeExtensionCommand('PullRequestsGithub.setPullRequestListData', 'lvce-editor', 'pull-request-github', 'open', [])
  await Command.executeExtensionCommand('PullRequestsGithub.show')

  const repository = Locator('.PullRequestDescription', { hasText: 'lvce-editor / pull-request-github' })
  await expect(repository).toBeVisible()
}
