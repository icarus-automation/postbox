import { useEffect, useEffectEvent, useState } from 'react'
import { contentKey } from './post-document'
import { contentOf, hasUnsavedChanges, type PostDraft } from './post-draft'
import { dropDraft, keepDraft, readDraft, type StoredDraft } from './post-draft-storage'

const KEEP_DELAY_MS = 400

/**
 * Keeps unsaved writing in this browser, and offers what an earlier visit left behind. While
 * there is an offer, nothing is kept, because that would replace the writing on offer.
 */
export function useDraftRecovery(key: string, draft: PostDraft) {
  const [offer, setOffer] = useState<StoredDraft | null>(() => {
    const kept = readDraft(key)
    // Saved after all, or saved again from another tab.
    const known = kept && contentKey(kept.content) === contentKey(contentOf(draft.saved))
    return known ? null : kept
  })

  const [leaving, setLeaving] = useState(false)

  const { content, saved } = draft
  const unsaved = hasUnsavedChanges(draft)

  function keep() {
    if (offer) return
    keepDraft(key, {
      keptAt: new Date().toISOString(),
      baseUpdatedAt: saved.updatedAt,
      content,
    })
  }
  const keepLatest = useEffectEvent(keep)

  useEffect(() => {
    if (offer || leaving) return
    if (!unsaved) {
      dropDraft(key)
      return
    }
    const timer = setTimeout(() => keepLatest(), KEEP_DELAY_MS)
    // A tab that closes before the timer runs still gets to keep its last words.
    const onHide = () => keepLatest()
    window.addEventListener('pagehide', onHide)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', onHide)
    }
  }, [key, content, unsaved, offer, leaving])

  function drop() {
    dropDraft(key)
    setOffer(null)
  }

  return {
    offer,
    /** Keeps the writing right away, before something that could lose it. */
    keep,
    /** Takes the offer away once it is on screen. */
    closeOffer: () => setOffer(null),
    /** Forgets the kept draft, because it is saved or not wanted. */
    drop,
    /** Forgets it and stops keeping more, because the person is leaving without saving. */
    abandon: () => {
      drop()
      setLeaving(true)
    },
  }
}
