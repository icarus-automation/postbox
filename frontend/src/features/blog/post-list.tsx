import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Navigate } from '@tanstack/react-router'
import { Newspaper, Plus, SearchX } from 'lucide-react'
import { useRef, type Ref } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { Page, PageHeader } from '@/components/page'
import { Pagination } from '@/components/pagination'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { pageParam } from '@/lib/search-params'
import { StatusTabs, TermFilter, TitleSearch } from './post-filters'
import { PostTable } from './post-table'
import { NEW_POST_ID } from './posts'
import { postsPageQuery } from './posts-api'
import type { BlogSearch } from './posts-search'

const route = getRouteApi('/_app/blog/')

export function PostList() {
  const search = route.useSearch()
  const page = search.page ?? 1
  const filtered = Boolean(search.status ?? search.category ?? search.tag ?? search.search)
  const newPost = useRef<HTMLAnchorElement>(null)

  const read = useQuery({
    ...postsPageQuery({ ...search, page }),
    // The last list stays up while the next one loads, so the filters do not jump.
    placeholderData: keepPreviousData,
  })
  const posts = read.data

  function content() {
    // A failed refresh keeps the list. A filter that failed has none of its own to keep.
    if (read.isError && !posts) {
      return (
        <ErrorAlert
          title="Could not load posts"
          message={errorMessage(read.error, 'Could not load posts.')}
          onRetry={() => void read.refetch()}
        />
      )
    }
    if (!posts) return <TableSkeleton label="Posts" rows={6} />

    if (!read.isPlaceholderData && page > posts.meta.lastPage) {
      // The list got shorter, or the link is old. An empty page would say there are no posts.
      return (
        <Navigate to="/blog" search={{ ...search, page: pageParam(posts.meta.lastPage) }} replace />
      )
    }
    if (posts.data.length === 0 && posts.meta.total > 0) {
      // Deleting the only post on the last page empties it. The page before it is on its way.
      return <TableSkeleton label="Posts" rows={6} />
    }
    if (posts.data.length === 0) {
      return filtered ? (
        <EmptyState icon={SearchX} title="No posts match">
          Try another filter, or{' '}
          <Link to="/blog" search={{}}>
            see every post
          </Link>
          .
        </EmptyState>
      ) : (
        <EmptyState icon={Newspaper} title="No posts yet" action={<NewPostLink search={search} />}>
          Write your first post. It stays a draft until you publish it.
        </EmptyState>
      )
    }
    return (
      <div aria-busy={read.isPlaceholderData} className="transition-opacity aria-busy:opacity-60">
        <TableCard>
          <PostTable
            posts={posts.data}
            search={search}
            onRowGone={() => newPost.current?.focus()}
          />
          <Pagination meta={posts.meta} />
        </TableCard>
      </div>
    )
  }

  return (
    <Page>
      <PageHeader
        title={
          <>
            Blog{' '}
            {posts && (
              <span className="font-normal text-muted-foreground tabular-nums">
                ({posts.meta.total})
              </span>
            )}
          </>
        }
        description="Posts for your website, newest change first."
        action={<NewPostLink ref={newPost} search={search} />}
      />

      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusTabs search={search} />
          <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
            <TitleSearch search={search} />
            <TermFilter kind="category" search={search} />
            <TermFilter kind="tag" search={search} />
          </div>
        </div>

        {content()}
      </div>
    </Page>
  )
}

/** Carries the filters along, so "Back to blog" returns to the same list. */
function NewPostLink({ search, ref }: { search: BlogSearch; ref?: Ref<HTMLAnchorElement> }) {
  return (
    <Button asChild>
      <Link ref={ref} to="/blog/$id" params={{ id: NEW_POST_ID }} search={search}>
        <Plus aria-hidden="true" />
        New post
      </Link>
    </Button>
  )
}
