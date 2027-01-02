import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import type { PublicationMove } from './publication'

const DONE: Record<PublicationMove, string> = {
  publish: 'published',
  unpublish: 'unpublished',
  archive: 'archived',
  restore: 'restored as a draft',
}

interface PublicationRowOptions {
  /** What a row holds, such as "Testimonial". */
  noun: string
  /** Moves it to another state, and throws what the API refused. */
  onMove: (move: PublicationMove) => Promise<unknown>
  /** Reads the list again after a move. */
  refresh: () => Promise<void>
  /** Takes focus when the row leaves the list, because its button is gone. Must be stable. */
  onRowGone: () => void
}

/** The state of one row in a list of things to publish: its dialogs, its moves and its focus. */
export function usePublicationRow({ noun, onMove, refresh, onRowGone }: PublicationRowOptions) {
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const [moving, setMoving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const moved = useRef(false)

  // A move can take the row off this list, and the button that had focus goes with it.
  useEffect(
    () => () => {
      if (moved.current && document.activeElement === document.body) onRowGone()
    },
    [onRowGone],
  )

  async function move(to: PublicationMove) {
    setMoving(true)
    setFailure(null)
    try {
      await onMove(to)
    } catch (error) {
      setFailure(errorMessage(error, `Could not ${to} it. Try again.`))
      setMoving(false)
      return
    }
    moved.current = true
    toast.success(`${noun} ${DONE[to]}`)
    await refresh()
    setMoving(false)
  }

  function open(next: 'edit' | 'delete', from: HTMLButtonElement | null) {
    opener.current = from
    setDialog(next)
  }

  /** What both dialogs take. Focus goes back to the button that opened one, if it is there. */
  const dialogProps = (which: 'edit' | 'delete') => ({
    open: dialog === which,
    onOpenChange: (next: boolean) => setDialog(next ? which : null),
    onFocusReturn: () => {
      if (opener.current?.isConnected) opener.current.focus()
      else onRowGone()
    },
  })

  return { moving, failure, move, open, dialogProps }
}
