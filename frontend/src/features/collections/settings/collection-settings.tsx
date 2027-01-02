import { useQueryClient } from '@tanstack/react-query'
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router'
import { Pencil, Plus, TableProperties } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { EmptyState } from '@/components/empty-state'
import { BackLink, Page, PageHeader } from '@/components/page'
import { TableCard } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemDescription } from '@/components/ui/item'
import { LIST_ORDER_NAMES } from '@/features/publishing/publication'
import { CollectionLoader } from '../collection-loader'
import { countEntries, deleteCollection, refreshCollections, type Collection } from '../collections'
import { CollectionFormDialog } from './collection-form-dialog'
import { FieldSheet } from './field-sheet'
import { FieldTable } from './field-table'

const route = getRouteApi('/_app/settings/collections/$key')

/** One collection's name and fields, for owners and admins. */
export function CollectionSettings() {
  const { key } = route.useParams()

  return (
    <CollectionLoader
      collectionKey={key}
      back={{ to: '/settings/collections', label: 'See every collection' }}
    >
      {(collection) => <Settings key={collection.id} collection={collection} />}
    </CollectionLoader>
  )
}

function Settings({ collection }: { collection: Collection }) {
  const { name, key, order, fields, entryCount } = collection
  const [adding, setAdding] = useState(false)
  const addButton = useRef<HTMLButtonElement>(null)
  const focusAddButton = () => addButton.current?.focus()

  return (
    <Page>
      <BackLink to="/settings/collections">Back to collections</BackLink>
      <PageHeader
        title={name}
        description={
          <>
            <code className="font-mono text-xs text-foreground">{key}</code>
            {` · ${LIST_ORDER_NAMES[order]} · `}
            <Link
              to="/collections/$key"
              params={{ key }}
              className="underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground"
            >
              {countEntries(entryCount)}
            </Link>
          </>
        }
        action={
          <>
            <CollectionFormDialog
              collection={collection}
              trigger={
                <Button variant="outline">
                  <Pencil aria-hidden="true" />
                  Rename
                </Button>
              }
            />
            <Button ref={addButton} onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" />
              Add field
            </Button>
          </>
        }
      />

      {fields.length === 0 ? (
        <EmptyState icon={TableProperties} title="No fields yet">
          Add a text field first. Its value is what an entry is called in lists.
        </EmptyState>
      ) : (
        <>
          <TableCard>
            <FieldTable collection={collection} onFieldGone={focusAddButton} />
          </TableCard>
          <p className="max-w-xl text-sm text-muted-foreground">
            Drag fields into the order forms show them in. The first text field is what an entry is
            called in lists. Keys identify fields in the API and cannot change.
          </p>
        </>
      )}

      <DeleteCollection collection={collection} />

      <FieldSheet
        collection={collection}
        open={adding}
        onOpenChange={setAdding}
        onFocusReturn={focusAddButton}
      />
    </Page>
  )
}

/** Only an empty collection can be deleted, so the button waits until it is one. */
function DeleteCollection({ collection }: { collection: Collection }) {
  const { id, name, entryCount } = collection
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  return (
    <Card className="py-0">
      <Item className="border-0">
        <ItemContent>
          <h2 className="leading-snug font-medium">Delete this collection</h2>
          <ItemDescription id="delete-collection-hint" className="line-clamp-none">
            {entryCount > 0
              ? `It still has ${countEntries(entryCount)}. Delete them first, archived ones included.`
              : 'It has no entries. Its fields go with it.'}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Button
            ref={button}
            variant="destructive"
            disabled={entryCount > 0}
            aria-describedby="delete-collection-hint"
            onClick={() => setOpen(true)}
          >
            Delete collection
          </Button>
        </ItemActions>
      </Item>
      <ConfirmDeleteDialog
        title={`Delete ${name}?`}
        description="Its fields go with it, and your website can no longer read it. This cannot be undone."
        noun="collection"
        open={open}
        onOpenChange={setOpen}
        onDelete={async () => {
          await deleteCollection(id)
          toast.success(`Deleted ${name}`)
          await navigate({ to: '/settings/collections' })
          await refreshCollections(queryClient)
        }}
        onFocusReturn={() => button.current?.focus()}
      />
    </Card>
  )
}
