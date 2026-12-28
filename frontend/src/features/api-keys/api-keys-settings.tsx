import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { Key } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
} from '@/components/ui/table'
import { SettingsPage } from '@/features/settings/settings-page'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { STACKED } from '@/lib/stacked-table'
import { apiKeysQuery, type ApiKey } from './api-keys'
import { CreateApiKeyDialog } from './create-api-key-dialog'
import { RevokeApiKeyDialog } from './revoke-api-key-dialog'

export function ApiKeysSettings() {
  const { data: keys, error, refetch } = useQuery(apiKeysQuery)

  return (
    <SettingsPage
      title={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          Admin API keys <Badge variant="warning">Server-only</Badge>
        </span>
      }
      description={
        <>
          For agents, scripts and servers that file drafts and read leads. Never put one in website
          code or send one from a browser. Your website uses the{' '}
          <Link
            to="/settings/integration-key"
            className="text-foreground underline underline-offset-4"
          >
            integration key
          </Link>{' '}
          instead.
        </>
      }
      action={keys && <CreateApiKeyDialog />}
    >
      {keys ? (
        <KeyTable keys={keys} />
      ) : error ? (
        <ErrorAlert
          title="Could not load the admin API keys"
          message={errorMessage(error, 'Could not load the admin API keys.')}
          onRetry={() => void refetch()}
        />
      ) : (
        <TableSkeleton label="Admin API keys" rows={3} />
      )}
    </SettingsPage>
  )
}

function KeyTable({ keys }: { keys: readonly ApiKey[] }) {
  if (keys.length === 0) {
    return (
      <EmptyState icon={Key} title="No admin API keys yet">
        Make one when an agent or script needs to file drafts or read leads.
      </EmptyState>
    )
  }

  return (
    <TableCard>
      <Table aria-label="Admin API keys" className={STACKED.table}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Key</TableHead>
            <TableHead scope="col">Created</TableHead>
            <TableHead scope="col">Last used</TableHead>
            <TableHead scope="col">Status</TableHead>
            <TableHead scope="col">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={STACKED.body}>
          {keys.map((key) => (
            <TableRow key={key.id} className={STACKED.row}>
              <TableRowHead
                className={cn(STACKED.name, 'max-w-72 min-w-32 wrap-anywhere stacked:pe-24')}
              >
                {key.name ?? 'Unnamed key'}
              </TableRowHead>
              <TableCell data-label="Key" className={STACKED.cell}>
                {key.keyPrefix && (
                  <code className="font-mono text-xs text-muted-foreground">{key.keyPrefix}…</code>
                )}
              </TableCell>
              <TableCell
                data-label="Created"
                className={cn(STACKED.cell, 'text-muted-foreground tabular-nums')}
              >
                {formatDateTime(key.createdAt)}
              </TableCell>
              <TableCell
                data-label="Last used"
                className={cn(STACKED.cell, 'text-muted-foreground tabular-nums')}
              >
                {key.lastUsedAt ? formatDateTime(key.lastUsedAt) : 'Never'}
              </TableCell>
              <TableCell data-label="Status" className={STACKED.cell}>
                {key.revokedAt ? (
                  <Badge variant="neutral">Revoked</Badge>
                ) : (
                  <Badge variant="success">Active</Badge>
                )}
              </TableCell>
              <TableCell className={cn(STACKED.actions, 'py-2 text-right stacked:right-4')}>
                {!key.revokedAt && <RevokeApiKeyDialog apiKey={key} />}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  )
}
