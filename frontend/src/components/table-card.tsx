import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/** The card every table sits in, edge to edge. */
export function TableCard({ children }: { children: ReactNode }) {
  return <Card className="@container/table-card gap-0 py-0">{children}</Card>
}

const WIDTHS = ['w-40', 'w-32', 'w-48', 'w-36']

/** Holds a table's place while it loads. `label` is the table's name. */
export function TableSkeleton({ label, rows }: { label: string; rows: number }) {
  return (
    <TableCard>
      <Table aria-label={`${label}, loading`}>
        <TableHeader>
          <TableRow>
            <TableHead>
              <Skeleton className="h-3 w-20" />
            </TableHead>
            <TableHead>
              <Skeleton className="ms-auto h-3 w-16" />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: rows }, (_, row) => (
            <TableRow key={row}>
              <TableCell className="py-4">
                <Skeleton className={`h-4 ${WIDTHS[row % WIDTHS.length] ?? 'w-40'}`} />
              </TableCell>
              <TableCell className="py-4">
                <Skeleton className="ms-auto h-4 w-20" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  )
}
