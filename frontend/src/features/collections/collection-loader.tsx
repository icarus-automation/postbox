import { useQuery } from '@tanstack/react-query'
import { Link, type LinkProps } from '@tanstack/react-router'
import { Layers } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { Page } from '@/components/page'
import { TableSkeleton } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import { errorMessage } from '@/lib/api'
import { collectionsQuery, type Collection } from './collections'

interface CollectionLoaderProps {
  /** The key in the address. */
  collectionKey: string
  /** Where to go when there is no such collection. */
  back: { to: LinkProps['to']; label: string }
  children: (collection: Collection) => ReactNode
}

/** Finds the collection a page is about, and says so when there is none. */
export function CollectionLoader({ collectionKey, back, children }: CollectionLoaderProps) {
  const { data, error, isFetching, refetch } = useQuery(collectionsQuery)
  const collection = data?.find(({ key }) => key === collectionKey)
  if (collection) return children(collection)

  return (
    <Page>
      {!data && error ? (
        <ErrorAlert
          title="Could not load this collection"
          message={errorMessage(error, 'Could not load this collection.')}
          onRetry={() => void refetch()}
        />
      ) : isFetching ? (
        // Someone may have added it since the list was read.
        <TableSkeleton label="Collection" rows={6} />
      ) : (
        <EmptyState
          as="h1"
          icon={Layers}
          title="Collection not found"
          action={
            <Button asChild variant="outline">
              <Link to={back.to}>{back.label}</Link>
            </Button>
          }
        >
          It may have been deleted, or the link may be wrong.
        </EmptyState>
      )}
    </Page>
  )
}
