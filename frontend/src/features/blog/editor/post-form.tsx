import { useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { History, TriangleAlert } from 'lucide-react'
import { useCallback, useMemo, useReducer, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAdmitted } from '@/features/auth/admission'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { storeAltEdits, withStoredImages } from '../media'
import { anchorRefusals, draftProblem, saveBody, takenSlugNote } from '../post-document'
import {
  draftReducer,
  hasUnsavedChanges,
  movesPublishedPost,
  openDraft,
  restoreContent,
  setSlug,
  setTitle,
  tidySlug,
} from '../post-draft'
import { draftKey, type StoredDraft } from '../post-draft-storage'
import { NEW_POST_ID, type EditorPost, type PostContent, type PostImage } from '../posts'
import { createPost, forgetPostLists, publishPost, savePost, unpublishPost } from '../posts-api'
import { useDraftRecovery } from '../use-draft-recovery'
import type { Edit } from './block-fields'
import { BlockList } from './block-list'
import { PostHeader, type Pending } from './post-header'
import { PostPreview } from './post-preview'
import { PostSettings } from './post-settings'
import { usePostShortcuts } from './use-post-shortcuts'

export interface PostFormProps {
  /** The post as it was when the editor opened. What the API says later arrives by saving. */
  initial: EditorPost
  /** A new post got its id. */
  onCreated: (id: string) => void
  /** The post was deleted. Leaves the editor. */
  onDeleted: () => Promise<void>
}

export function PostForm({ initial, onCreated, onDeleted }: PostFormProps) {
  const queryClient = useQueryClient()
  const { user, workspace } = useAdmitted()
  const [draft, dispatch] = useReducer(draftReducer, initial, openDraft)
  const { content, saved } = draft
  const isNew = saved.id === NEW_POST_ID
  const published = saved.status === 'published'
  const unsaved = useMemo(() => hasUnsavedChanges(draft), [draft])

  const keyOf = (postId: string) => draftKey(workspace.id, user.id, postId)
  const recovery = useDraftRecovery(keyOf(saved.id), draft)

  const page = useRef<HTMLDivElement>(null)
  const [previewing, setPreviewing] = useState(false)
  const [pending, setPending] = useState<Pending>(null)
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)
  const [slugNote, setSlugNote] = useState<string | null>(null)
  // A cleared slug is the title's again. The box stays empty until the person leaves it, or the
  // title's slug would be in the way of the one they are about to type.
  const [slugCleared, setSlugCleared] = useState(false)

  const edit = useCallback<Edit>(
    (change, key) => dispatch({ type: 'edit', change, key, at: Date.now() }),
    [],
  )
  const history = useMemo(
    () => ({ undo: () => dispatch({ type: 'undo' }), redo: () => dispatch({ type: 'redo' }) }),
    [],
  )

  /** Sends what is on screen. Null means it did not work, and the page says why. */
  async function persist(): Promise<EditorPost | null> {
    const problem = draftProblem(saveBody(content), saved)
    if (problem) {
      setFailure({ title: 'Not saved', message: problem })
      return null
    }
    setFailure(null)
    // The session may have ended, and then this request sends the person to sign in.
    recovery.keep()

    const { stored, failed } = await storeAltEdits(content)
    dispatch({ type: 'images-stored', stored })
    const sent = withStoredImages(content, stored)
    const body = saveBody(sent)

    try {
      const post = isNew ? await createPost(body) : await savePost(saved.id, body)
      recovery.drop()
      setSlugNote(takenSlugNote(body.slug ?? content.slug, post.slug))
      dispatch({ type: 'saved', sent, post })
      forgetPostLists(queryClient)
      if (failed.length > 0) setFailure(altFailure(failed))
      if (isNew) onCreated(post.id)
      return post
    } catch (error) {
      dispatch({ type: 'anchors-refused', refusals: anchorRefusals(error, body.blocks), sent })
      setFailure({
        title: 'Not saved',
        message: errorMessage(error, 'Could not save. Try again.'),
      })
      return null
    }
  }

  async function save() {
    if (pending) return
    setPending('save')
    const post = await persist()
    setPending(null)
    if (post) toast.success(post.status === 'published' ? 'Post updated' : 'Draft saved')
  }

  /** Publishing sends out the saved post, so what is on screen is saved first. */
  async function publish() {
    if (pending) return
    setPending('publish')
    const post = await persist()
    if (post) {
      await changeStatus(() => publishPost(post.id), {
        done: 'Published',
        title: 'Not published',
        fallback: 'Could not publish. Try again.',
      })
    }
    setPending(null)
  }

  /** Takes the post off the site, and leaves unsaved writing on screen. */
  async function unpublish() {
    if (pending) return
    setPending('unpublish')
    setFailure(null)
    await changeStatus(() => unpublishPost(saved.id), {
      done: 'Unpublished',
      title: 'Not unpublished',
      fallback: 'Could not unpublish. Try again.',
    })
    setPending(null)
  }

  async function changeStatus(
    request: () => Promise<EditorPost>,
    copy: { done: string; title: string; fallback: string },
  ) {
    try {
      dispatch({ type: 'status-changed', post: await request() })
      forgetPostLists(queryClient)
      toast.success(copy.done)
    } catch (error) {
      setFailure({ title: copy.title, message: errorMessage(error, copy.fallback) })
    }
  }

  /** Forgets everything about the deleted post, with any unsaved writing, and leaves. */
  async function leaveDeleted() {
    recovery.abandon()
    forgetPostLists(queryClient)
    await onDeleted()
  }

  usePostShortcuts(page, { save: () => void save(), ...history })

  return (
    <div ref={page} className="grid grid-cols-1 gap-6">
      {/* Stays in view, under the phone's own bar, so a save and its errors are never far. */}
      <div className="sticky top-14 z-10 -mx-1 grid grid-cols-1 gap-3 border-b bg-background/95 px-1 py-3 backdrop-blur-sm md:top-0">
        <PostHeader
          saved={saved}
          unsaved={unsaved}
          pending={pending}
          previewing={previewing}
          history={history}
          canUndo={draft.past.length > 0}
          canRedo={draft.future.length > 0}
          onPreviewChange={setPreviewing}
          onSave={() => void save()}
          onPublish={() => void publish()}
          onUnpublish={() => void unpublish()}
          onDeleted={leaveDeleted}
        />
        {failure && <ErrorAlert title={failure.title} message={failure.message} />}
      </div>

      {recovery.offer && (
        <RecoveryOffer
          kept={recovery.offer}
          stale={!isNew && recovery.offer.baseUpdatedAt !== saved.updatedAt}
          onRestore={(kept) => {
            edit(restoreContent(kept))
            recovery.closeOffer()
          }}
          onDiscard={recovery.drop}
        />
      )}

      {previewing ? (
        <PostPreview content={content} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
          <h1 className="sr-only">{content.title.trim() || (isNew ? 'New post' : 'Untitled')}</h1>
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <div className="grid grid-cols-1 gap-4">
              <FormField id="post-title" label="Title">
                {(control) => (
                  <Input
                    type="text"
                    autoComplete="off"
                    maxLength={200}
                    // A new post starts at its title.
                    autoFocus={isNew && content.title === ''}
                    className="h-12 text-2xl font-semibold tracking-tight md:text-2xl"
                    value={content.title}
                    onChange={(event) => {
                      setSlugNote(null)
                      edit(setTitle(event.target.value), 'title')
                    }}
                    {...control}
                  />
                )}
              </FormField>

              <FormField
                id="post-slug"
                label="Slug"
                hint={
                  published
                    ? 'The end of the web address for this post.'
                    : content.hasCustomSlug
                      ? 'You set this slug, so changing the title leaves it alone. Clear it to make it from the title again.'
                      : 'Made from the title as you type. Type your own to keep it fixed.'
                }
              >
                {(control) => (
                  <Input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={200}
                    className="font-mono"
                    value={slugCleared && !content.hasCustomSlug ? '' : content.slug}
                    onChange={(event) => {
                      setSlugNote(null)
                      setSlugCleared(event.target.value.trim() === '')
                      edit(setSlug(event.target.value), 'slug')
                    }}
                    onBlur={() => {
                      setSlugCleared(false)
                      dispatch({ type: 'tidy', change: tidySlug })
                    }}
                    {...control}
                  />
                )}
              </FormField>
              {/* Always here, so a screen reader hears the note arrive after a save. */}
              <p role="status" className="text-sm text-muted-foreground empty:hidden">
                {slugNote}
              </p>

              {movesPublishedPost(draft) && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-lg bg-warning px-4 py-3 text-sm text-warning-ink"
                >
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <div className="grid gap-0.5">
                    <p className="font-medium">Old links will break</p>
                    <p>
                      This post is live at <span className="font-mono break-all">/{saved.slug}</span>
                      . When you update it, that address stops working, along with every link people
                      have shared or saved.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <BlockList draft={draft} edit={edit} history={history} />
          </div>

          <PostSettings content={content} edit={edit} />
        </div>
      )}

      <LeaveGuard unsaved={unsaved} onLeave={recovery.abandon} />
    </div>
  )
}

function altFailure(failed: PostImage[]): { title: string; message: string } {
  const names = failed.map((image) => `“${image.alt}”`).join(', ')
  return {
    title: 'Alt text not saved',
    message: `Everything else is saved. The new alt text for ${names} needs the picture uploaded again, and that did not work. Use “Replace image” with the same file, and the text you typed goes with it.`,
  }
}

interface RecoveryOfferProps {
  kept: StoredDraft
  /** The post was saved again since, from somewhere else. */
  stale: boolean
  onRestore: (content: PostContent) => void
  onDiscard: () => void
}

function RecoveryOffer({ kept, stale, onRestore, onDiscard }: RecoveryOfferProps) {
  return (
    <section
      aria-label="Unsaved changes from earlier"
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border bg-muted/50 px-4 py-3"
    >
      <div className="flex min-w-0 flex-1 basis-72 gap-2.5 text-sm">
        <History aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <div className="grid gap-0.5">
          <p className="font-medium">You have unsaved changes from earlier</p>
          <p className="text-muted-foreground">
            This browser kept them on {formatDateTime(kept.keptAt)}.
            {stale &&
              ' The post was saved again after that, and restoring puts your older version on screen.'}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDiscard}>
          Discard
        </Button>
        <Button type="button" size="sm" onClick={() => onRestore(kept.content)}>
          Restore
        </Button>
      </div>
    </section>
  )
}

/** Unsaved changes ask before the person leaves, here or by closing the tab. */
function LeaveGuard({ unsaved, onLeave }: { unsaved: boolean; onLeave: () => void }) {
  const blocker = useBlocker({
    disabled: !unsaved,
    enableBeforeUnload: unsaved,
    withResolver: true,
    // Signing out asked already. When a session ends by itself, the writing waits in this
    // browser, and signing in leads back to it.
    shouldBlockFn: ({ current, next }) =>
      next.pathname !== current.pathname && next.pathname !== '/login',
  })
  const blocked = blocker.status === 'blocked'

  return (
    <Dialog
      open={blocked}
      onOpenChange={(open) => {
        if (!open) blocker.reset?.()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>
            Your latest changes to this post are not saved. Leaving discards them.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={blocker.reset}>
            Keep editing
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onLeave()
              blocker.proceed?.()
            }}
          >
            Leave without saving
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
