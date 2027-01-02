import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import { Layers, Plus } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
} from '@/components/ui/table'
import { LIST_ORDER_NAMES } from '@/features/publishing/publication'
import { SettingsPage } from '@/features/settings/settings-page'
import { errorMessage } from '@/lib/api'
import { STACKED } from '@/lib/stacked-table'
import { collectionsQuery, type Collection } from '../collections'
import { CollectionFormDialog } from './collection-form-dialog'

/** Every collection, for owners and admins to set up. */
export function CollectionList() {
  const navigate = useNavigate()
  const { data: collections, error, refetch } = useQuery(collectionsQuery)

  return (
    <SettingsPage
      title="Collections"
      description="Content types of your own, such as team members or case studies. Each one has its own fields and its own place in the sidebar."
      action={
        collections && (
          <CollectionFormDialog
            trigger={
              <Button>
                <Plus aria-hidden="true" />
                Add collection
              </Button>
            }
            // It has no fields yet, and those are on its own page.
            onAdded={({ key }) =>
              void navigate({ to: '/settings/collections/$key', params: { key } })
            }
          />
        )
      }
    >
      {collections ? (
        collections.length === 0 ? (
          <EmptyState icon={Layers} title="No collections yet">
            Add one, give it fields, and your team can fill it in.
          </EmptyState>
        ) : (
          <CollectionTable collections={collections} />
        )
      ) : error ? (
        <ErrorAlert
          title="Could not load collections"
          message={errorMessage(error, 'Could not load collections.')}
          onRetry={() => void refetch()}
        />
      ) : (
        <TableSkeleton label="Collections" rows={4} />
      )}
    </SettingsPage>
  )
}

function CollectionTable({ collections }: { collections: readonly Collection[] }) {
  return (
    <TableCard>
      <Table aria-label="Collections" className={STACKED.table}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Key</TableHead>
            <TableHead scope="col">Order</TableHead>
            <TableHead scope="col">Fields</TableHead>
            <TableHead scope="col">Entries</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={STACKED.body}>
          {collections.map((collection) => (
            <TableRow key={collection.id} className={cn(STACKED.row, 'relative')}>
              <TableRowHead className={cn(STACKED.name, 'max-w-72 min-w-28 wrap-anywhere')}>
                {/* The link's ::after covers the row, so the whole row is the target. */}
                <Link
                  to="/settings/collections/$key"
                  params={{ key: collection.key }}
                  className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                >
                  {collection.name}
                </Link>
              </TableRowHead>
              <TableCell data-label="Key" className={STACKED.cell}>
                <code className="font-mono text-xs text-muted-foreground">{collection.key}</code>
              </TableCell>
              <TableCell data-label="Order" className={STACKED.cell}>
                {LIST_ORDER_NAMES[collection.order]}
              </TableCell>
              <TableCell data-label="Fields" className={cn(STACKED.cell, 'tabular-nums')}>
                {collection.fields.length}
              </TableCell>
              <TableCell data-label="Entries" className={cn(STACKED.cell, 'tabular-nums')}>
                {collection.entryCount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  )
}
