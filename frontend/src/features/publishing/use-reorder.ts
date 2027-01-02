import { arrayMove } from '@dnd-kit/sortable'
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'

interface ReorderOptions<T> {
  /** The list as it was read last. */
  items: readonly T[]
  /** The query it came from. */
  queryKey: QueryKey
  /** Puts a new order into what that query holds. */
  write: (held: unknown, items: T[]) => unknown
  /** Sends the whole order. */
  save: (ids: string[]) => Promise<void>
  /** Reads the list again once every drag is saved. */
  refresh: () => Promise<void>
}

/** A list that takes its new order the moment something is dropped, and saves it after. */
export function useReorder<T extends { id: string }>({
  items,
  queryKey,
  write,
  save,
  refresh,
}: ReorderOptions<T>) {
  const queryClient = useQueryClient()
  // The query hands over its new order a moment late, and the row would jump back until then.
  const [dropped, setDropped] = useState<{ from: readonly T[]; items: readonly T[] } | null>(null)
  const shown = dropped?.from === items ? dropped.items : items

  const mutationKey = ['reorder', ...queryKey]
  const { mutate } = useMutation({
    mutationKey,
    // One at a time, so the last drag is also the last one saved.
    scope: { id: JSON.stringify(mutationKey) },
    mutationFn: save,
    onError: (error) => {
      toast.error(errorMessage(error, 'Could not save the order. Try again.'))
    },
    // Reading it any sooner would undo a drag that is still on its way.
    onSettled: () => (queryClient.isMutating({ mutationKey }) === 1 ? refresh() : undefined),
  })

  function move(id: string, to: number) {
    const from = shown.findIndex((item) => item.id === id)
    if (from === -1 || to === -1 || from === to) return
    const next = arrayMove([...shown], from, to)
    setDropped({ from: items, items: next })
    void queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, (held: unknown) => held && write(held, next))
    mutate(next.map((item) => item.id))
  }

  return { items: shown, move }
}

/** `write` for a query that holds a page of a list. */
export function writePage(held: unknown, data: readonly unknown[]): unknown {
  return { ...(held as object), data }
}
