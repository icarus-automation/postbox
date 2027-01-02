import { Badge } from '@/components/ui/badge'
import { PostStatusBadge } from '@/features/blog/status-badge'
import type { PublicationStatus } from './publication'

export function PublicationStatusBadge({ status }: { status: PublicationStatus }) {
  if (status === 'archived') return <Badge variant="neutral">Archived</Badge>
  return <PostStatusBadge status={status} />
}
