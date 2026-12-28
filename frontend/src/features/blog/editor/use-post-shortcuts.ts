import { useEffect, useEffectEvent, type RefObject } from 'react'

interface PostShortcuts {
  save: () => void
  undo: () => void
  redo: () => void
}

/**
 * Save, undo and redo from anywhere on the page, even with nothing focused. Undo goes through
 * the post's own history in every field. The browser's undo knows one field at a time and
 * loses track when the page changes a field itself.
 */
export function usePostShortcuts(
  page: RefObject<HTMLElement | null>,
  { save, undo, redo }: PostShortcuts,
): void {
  /** False in a dialog or a menu, and in a box that is not part of the post. */
  function isOurs({ target }: Event): boolean {
    if (!(target instanceof Element) || target === document.body) return true
    return page.current?.contains(target) === true && !target.closest('[data-own-undo]')
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return
    const key = event.key.toLowerCase()

    if (key === 's' && !event.shiftKey) {
      // Not the browser's "save page", wherever the focus is.
      event.preventDefault()
      if (!document.querySelector('[data-slot="dialog-content"]') && !event.repeat) save()
      return
    }
    // A text block's editor takes these keys itself and sends them to the same history.
    if (event.defaultPrevented || !isOurs(event)) return
    if (key === 'z') {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    } else if (key === 'y' && !event.shiftKey) {
      event.preventDefault()
      redo()
    }
  })

  /** Undo from the browser's own menu, or a phone's keyboard. */
  const onBeforeInput = useEffectEvent((event: InputEvent) => {
    const { inputType } = event
    if ((inputType !== 'historyUndo' && inputType !== 'historyRedo') || !isOurs(event)) return
    event.preventDefault()
    if (inputType === 'historyUndo') undo()
    else redo()
  })

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => onKeyDown(event)
    const beforeInput = (event: InputEvent) => onBeforeInput(event)
    document.addEventListener('keydown', keyDown)
    document.addEventListener('beforeinput', beforeInput)
    return () => {
      document.removeEventListener('keydown', keyDown)
      document.removeEventListener('beforeinput', beforeInput)
    }
  }, [])
}
