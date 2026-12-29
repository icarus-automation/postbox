import { useQuery } from '@tanstack/react-query'
import { getRouteApi, useNavigate } from '@tanstack/react-router'
import { SearchX } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { BackLink, Page } from '@/components/page'
import { Skeleton } from '@/components/ui/skeleton'
import { errorMessage, hasStatus } from '@/lib/api'
import { blankPost } from '../post-document'
import { NEW_POST_ID } from '../posts'
import { postQuery } from '../posts-api'
import { PostForm, type PostFormProps } from './post-form'

const route = getRouteApi('/_app/blog/$id')

/** The page at `/blog/new` and `/blog/$id`. */
export function PostEditor() {
  const { id } = route.useParams()
  const search = route.useSearch()
  const navigate = useNavigate()
  const [session, setSession] = useState({ id, count: 0, createdId: '' })

  // Each post opens a fresh editor. The exception is a new post that got its id by saving. It
  // moves to its own address with the same editor, and keeps the cursor and the undo history.
  if (session.id !== id) {
    const count = id === session.createdId ? session.count : session.count + 1
    setSession({ id, count, createdId: '' })
  }

  function moveToOwnAddress(createdId: string) {
    setSession((current) => ({ ...current, createdId }))
    void navigate({
      to: '/blog/$id',
      params: { id: createdId },
      search,
      replace: true,
      resetScroll: false,
      ignoreBlocker: true,
    })
  }

  /** The post is gone, so its address goes from the history and unsaved changes do not matter. */
  function returnToList(): Promise<void> {
    return navigate({ to: '/blog', search, replace: true, ignoreBlocker: true })
  }

  return (
    <Page>
      {/* Carries the list's filters and page, so it returns to the same list. */}
      <BackLink to="/blog" search={search}>
        Back to blog
      </BackLink>
      <PostLoader
        key={session.count}
        id={id}
        onCreated={moveToOwnAddress}
        onDeleted={returnToList}
      />
    </Page>
  )
}

interface PostLoaderProps extends Omit<PostFormProps, 'initial'> {
  id: string
}

function PostLoader({ id, ...handlers }: PostLoaderProps) {
  const [initial, setInitial] = useState(() => (id === NEW_POST_ID ? blankPost() : null))
  // Reads once to open the editor. A later read would have nowhere to go but over someone's
  // writing, and one from an earlier visit may be out of date.
  const read = useQuery({ ...postQuery(id), enabled: initial === null, refetchOnMount: 'always' })
  if (!initial && read.isFetchedAfterMount && read.data && !read.isError) setInitial(read.data)

  if (initial) return <PostForm initial={initial} {...handlers} />

  if (hasStatus(read.error, 404)) {
    return (
      <EmptyState as="h1" icon={SearchX} title="Post not found">
        It was deleted, or it belongs to another organization.
      </EmptyState>
    )
  }
  if (read.isError && !read.isFetching) {
    return (
      <ErrorAlert
        title="Could not load this post"
        message={errorMessage(read.error, 'Could not load this post.')}
        onRetry={() => void read.refetch()}
      />
    )
  }
  return (
    <div role="status" className="grid grid-cols-1 gap-6">
      <span className="sr-only">Loading the post</span>
      <Skeleton className="h-9 w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-6">
          <Skeleton className="h-12" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  )
}
