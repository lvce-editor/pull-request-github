import type { Test } from '@lvce-editor/test-with-playwright'

export const name = 'pull-requests-github.no-git-repository'

export const test: Test = async ({ Command, expect, FileSystem, Locator }) => {
  const tmpDir = await FileSystem.getTmpDir()
  await FileSystem.mkdir(tmpDir)
  // eslint-disable-next-line e2e/prefer-typed-api -- pinned @lvce-editor/test-with-playwright has no typed Workspace.setUri
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.executeExtensionCommand('PullRequestsGithub.clearPullRequestData')
  await Command.executeExtensionCommand('PullRequestsGithub.show')

  const message = Locator('.PullRequestMessage')
  await expect(message).toContainText('No Git repository was found in the current workspace.')
  await expect(message).toContainText('Error code: E_GIT_REPOSITORY_NOT_FOUND')
}
