import { i18nString } from '@lvce-editor/i18n'

export const RefreshPullRequests = i18nString('Refresh pull requests')
export const SelectAllPullRequests = i18nString('Select all pull requests')
export const MarkAs = i18nString('Mark as')
export const UpdatingPullRequests = i18nString('Updating pull requests…')
export const BackToPullRequests = i18nString('Back to pull requests')
export const FilterPullRequests = i18nString('Filter pull requests')
export const CreatePullRequest = i18nString('Create Pull Request')
export const BackToList = i18nString('Back to list')
export const FromBranch = i18nString(' from ')
export const Overview = i18nString('Overview')
export const Details = i18nString('Details')
export const Labels = i18nString('Labels')
export const Conversation = i18nString('Conversation')
export const Checks = i18nString('Checks')
export const CheckStatusUnavailable = i18nString('Check status is unavailable')
export const NoChecksReported = i18nString('No checks reported')
export const NoDescription = i18nString('No description')
export const ShowDiffAnyway = i18nString('Show diff anyway')
export const Changes = i18nString('Changes')
export const DiffHidden = i18nString('Large or generated diffs are hidden by default.')
export const LoadingDiff = i18nString('Loading diff…')
export const UnableToLoadDiff = i18nString('Unable to load the diff.')
export const DiffUnavailable = i18nString('Diff not available for this file.')
export const NoChangedFiles = i18nString('No changed files in this pull request.')
export const Commits = i18nString('Commits')
export const NoCommits = i18nString('No commits in this pull request.')
export const PullRequestDetails = i18nString('Pull request details')
export const PullRequestPages = i18nString('Pull request pages')
export const PullRequestState = i18nString('Pull request state')

export const selectedCount = (count: number): string => {
  return i18nString('{count} selected', { count })
}

export const wantToMerge = (commits: string): string => {
  return i18nString(' wants to merge {commits} into ', { commits })
}

export const openPullRequest = (number: number): string => {
  return i18nString('Open pull request #{number}', { number })
}

export const errorCode = (code: string): string => {
  return i18nString('Error code: {code}', { code })
}

export const comments = (count: number): string => {
  return i18nString('{count} comments', { count })
}

export const selectPullRequest = (number: number): string => {
  return i18nString('Select pull request {number}', { number })
}

export const pullRequestTitle = (number: number, title: string): string => {
  return i18nString('Pull request {number}: {title}', { number, title })
}
