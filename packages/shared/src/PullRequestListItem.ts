import type { PullRequestSummary } from './PullRequestData.ts'

export interface PullRequestLabel {
  readonly color: string
  readonly name: string
}

export interface PullRequestListItem extends PullRequestSummary {
  readonly author: string
  readonly comments: number
  readonly draft: boolean
  readonly isArchived?: boolean
  // Mocked list data is passed through without normalization and may omit labels.
  readonly labels?: readonly PullRequestLabel[]
  readonly nodeId?: string
  readonly number: number
  readonly updatedAt: string
  readonly url: string
}
