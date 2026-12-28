import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Folder, Pencil, Plus, Tags } from 'lucide-react'
import { useRef } from 'react'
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
import { useIsEditor } from '@/features/auth/admission'
import { SettingsPage } from '@/features/settings/settings-page'
import { errorMessage } from '@/lib/api'
import { STACKED } from '@/lib/stacked-table'
import { countPosts, termsQuery, type Term, type TermKind } from './blog-terms'
import { DeleteTermDialog } from './delete-term-dialog'
import { TERM_COPY } from './term-copy'
import { TermFormDialog } from './term-form-dialog'

/** The organization's categories or tags. Everyone sees them. Owners and admins change them. */
export function BlogTermList({ kind }: { kind: TermKind }) {
  const copy = TERM_COPY[kind]
  const editor = useIsEditor()
  const { data: terms, error, refetch } = useQuery(termsQuery(kind))
  const addButton = useRef<HTMLButtonElement>(null)

  return (
    <SettingsPage
      title={copy.title}
      description={copy.intro}
      action={
        editor &&
        terms && (
          <TermFormDialog
            kind={kind}
            trigger={
              <Button ref={addButton}>
                <Plus aria-hidden="true" />
                Add {copy.noun}
              </Button>
            }
          />
        )
      }
    >
      {terms ? (
        terms.length === 0 ? (
          <EmptyState icon={kind === 'category' ? Folder : Tags} title={`No ${copy.plural} yet`}>
            {editor
              ? 'Add one here to use on your posts.'
              : 'They appear here once an owner or admin adds one.'}
          </EmptyState>
        ) : (
          <TermTable
            kind={kind}
            terms={terms}
            editor={editor}
            onDeleted={() => addButton.current?.focus()}
          />
        )
      ) : error ? (
        <ErrorAlert
          title={`Could not load ${copy.plural}`}
          message={errorMessage(error, `Could not load ${copy.plural}.`)}
          onRetry={() => void refetch()}
        />
      ) : (
        <TableSkeleton label={copy.title} rows={5} />
      )}

      {!editor && (
        <p className="text-sm text-muted-foreground">
          An owner or admin can add, rename and delete {copy.plural} here.
        </p>
      )}
    </SettingsPage>
  )
}

interface TermTableProps {
  kind: TermKind
  terms: readonly Term[]
  editor: boolean
  onDeleted: () => void
}

function TermTable({ kind, terms, editor, onDeleted }: TermTableProps) {
  return (
    <TableCard>
      <Table aria-label={TERM_COPY[kind].title} className={STACKED.table}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Link</TableHead>
            <TableHead scope="col">Posts</TableHead>
            {editor && (
              <TableHead scope="col">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody className={STACKED.body}>
          {terms.map((term) => (
            <TableRow key={term.id} className={STACKED.row}>
              <TableRowHead
                className={cn(
                  STACKED.name,
                  'max-w-72 min-w-28 wrap-anywhere',
                  editor && 'stacked:pe-20',
                )}
              >
                {term.name}
              </TableRowHead>
              <TableCell
                data-label="Link"
                className={cn(STACKED.cell, 'max-w-72 whitespace-normal')}
              >
                <code className="font-mono text-xs wrap-anywhere text-muted-foreground">
                  {term.slug}
                </code>
              </TableCell>
              <TableCell data-label="Posts" className={STACKED.cell}>
                {term.postCount > 0 ? (
                  <Link
                    to="/blog"
                    search={kind === 'category' ? { category: term.slug } : { tag: term.slug }}
                    className="underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground"
                  >
                    {countPosts(term.postCount)}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">No posts</span>
                )}
              </TableCell>
              {editor && (
                <TableCell className={cn(STACKED.actions, 'py-2')}>
                  <div className="flex justify-end gap-1">
                    <TermFormDialog
                      kind={kind}
                      term={term}
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Rename ${term.name}`}
                          title="Rename"
                          className="text-muted-foreground"
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                      }
                    />
                    <DeleteTermDialog kind={kind} term={term} onDeleted={onDeleted} />
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  )
}
