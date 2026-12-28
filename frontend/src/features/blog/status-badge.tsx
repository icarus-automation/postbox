import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import type { PostStatus } from './posts'

export function PostStatusBadge({ status }: { status: PostStatus }) {
  const published = status === 'published'
  return (
    <Badge variant={published ? 'success' : 'warning'} className="gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          published ? 'bg-success-ink' : 'bg-warning-ink',
        )}
      />
      {published ? 'Published' : 'Draft'}
    </Badge>
  )
}
