import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useCanDeletePosts } from '@/features/auth/admission'
import type { TermRef } from '@/features/blog-terms/blog-terms'
import { formatDateTime } from '@/lib/format'
import { STACKED } from '@/lib/stacked-table'
import { PostRowMenu } from './post-row-menu'
import type { PostSummary } from './posts'
import type { BlogSearch } from './posts-search'
import { PostStatusBadge } from './status-badge'

/** Tags beyond this many show as a count, so a row stays short. */
const SHOWN_TAGS = 3

interface PostTableProps {
  posts: readonly PostSummary[]
  /** Goes along to the post, so its "Back to blog" returns to this list. */
  search: BlogSearch
  /** Takes focus after a delete, because the row and its button are gone. */
  onRowGone: () => void
}

/** One row for each post. A narrow table stacks its cells, and the whole row opens the post. */
export function PostTable({ posts, search, onRowGone }: PostTableProps) {
  const canDelete = useCanDeletePosts()

  return (
    <Table aria-label="Posts" className={STACKED.table}>
      <TableHeader className={STACKED.header}>
        <TableRow>
          <TableHead scope="col">Title</TableHead>
          <TableHead scope="col">Category</TableHead>
          <TableHead scope="col">Tags</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">Updated</TableHead>
          {canDelete && (
            <TableHead scope="col">
              <span className="sr-only">Actions</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody className={STACKED.body}>
        {posts.map((post) => (
          <TableRow key={post.id} className={STACKED.row}>
            {/* The link covers the whole cell, so a click anywhere in it opens the post. */}
            <TableCell
              className={cn(
                STACKED.name,
                'group/post relative max-w-md min-w-48 whitespace-normal stacked:static',
                canDelete && 'stacked:pe-10',
              )}
            >
              <Link
                to="/blog/$id"
                params={{ id: post.id }}
                search={search}
                className="font-medium wrap-anywhere underline-offset-4 outline-none group-hover/post:underline after:absolute after:inset-0 focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                {post.title}
              </Link>
              <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">/{post.slug}</p>
            </TableCell>
            <TableCell
              data-label="Category"
              className={cn(STACKED.cell, 'max-w-48 wrap-anywhere whitespace-normal')}
            >
              {post.category ? post.category.name : <None />}
            </TableCell>
            <TableCell data-label="Tags" className={cn(STACKED.cell, 'whitespace-normal')}>
              <Tags tags={post.tags} />
            </TableCell>
            <TableCell data-label="Status" className={STACKED.cell}>
              <div>
                <PostStatusBadge status={post.status} />
              </div>
            </TableCell>
            <TableCell
              data-label="Updated"
              className={cn(STACKED.cell, 'text-muted-foreground tabular-nums')}
            >
              {formatDateTime(post.updatedAt)}
            </TableCell>
            {canDelete && (
              <TableCell className={cn(STACKED.actions, 'py-2 text-end')}>
                <PostRowMenu post={post} onRowGone={onRowGone} />
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function Tags({ tags }: { tags: readonly TermRef[] }) {
  if (tags.length === 0) return <None />
  const more = tags.length - SHOWN_TAGS

  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.slice(0, SHOWN_TAGS).map((tag) => (
        <Badge key={tag.id} variant="neutral">
          {tag.name}
        </Badge>
      ))}
      {more > 0 && <span className="text-xs text-muted-foreground">+{more} more</span>}
    </div>
  )
}

function None() {
  return <span className="text-muted-foreground">None</span>
}
