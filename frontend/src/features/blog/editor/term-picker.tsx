import { Combobox } from '@base-ui/react/combobox'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, X } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { FieldError } from '@/components/ui/field'
import { Label } from '@/components/ui/label'
import { Spinner } from '@/components/ui/spinner'
import {
  createTerm,
  NAME_MAX_LENGTH,
  slugify,
  termsQuery,
  withTerm,
  type TermKind,
  type TermRef,
} from '@/features/blog-terms/blog-terms'
import { TERM_COPY } from '@/features/blog-terms/term-copy'
import { errorMessage } from '@/lib/api'

interface TermPickerProps {
  kind: TermKind
  label: string
  hint: string
  picked: readonly TermRef[]
  /** How many a post can have. With room for one, a new pick takes its place. */
  max: number
  onPick: (term: TermRef) => void
  onRemove: (term: TermRef) => void
}

/** The id of the row that adds what someone typed. */
const NEW = 'new'

/** Finds a category or tag by name. A name nobody has used yet is added on the spot. */
export function TermPicker({ kind, label, hint, picked, max, onPick, onRemove }: TermPickerProps) {
  const id = useId()
  const queryClient = useQueryClient()
  const termsRead = useQuery(termsQuery(kind))
  const box = useRef<HTMLDivElement>(null)
  /** Whether someone moved the highlight, and not the list as it opened or got shorter. */
  const moved = useRef(false)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { noun, plural } = TERM_COPY[kind]
  const terms: readonly TermRef[] = termsRead.data ?? []
  const full = max > 1 && picked.length >= max

  const name = text.trim().replace(/\s+/g, ' ')
  const isNew =
    termsRead.data !== undefined &&
    name.length <= NAME_MAX_LENGTH &&
    slugify(name) !== '' &&
    !terms.some((term) => term.name.toLocaleLowerCase() === name.toLocaleLowerCase())

  async function add(newName: string) {
    if (adding) return
    setAdding(true)
    try {
      const term = await createTerm(kind, { name: newName })
      queryClient.setQueryData(termsQuery(kind).queryKey, (known) => withTerm(known ?? [], term))
      onPick(refOf(term))
    } catch (cause) {
      setError(errorMessage(cause, `Could not add ${newName}. Try again.`))
    } finally {
      setAdding(false)
    }
  }

  function change(next: TermRef[], { reason, event }: Combobox.Root.ChangeEventDetails) {
    // Escape in a closed list would take every term off the post.
    if (reason === 'escape-key') return
    // The list opens on a term the post has, and Enter alone must not take that off.
    const unasked = reason === 'item-press' && event.type === 'keydown' && !moved.current
    // The list would stay open for another pick.
    if (reason === 'item-press') setOpen(false)
    setError(null)
    const added = next.find((term) => !picked.some((other) => other.id === term.id))
    const removed = picked.find((term) => !next.some((other) => other.id === term.id))
    if (added?.id === NEW) void add(added.name)
    else if (added) onPick(refOf(added))
    else if (removed && !unasked) onRemove(removed)
  }

  return (
    <div className="grid grid-cols-1 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Combobox.Root
        multiple
        autoHighlight
        items={isNew ? [...terms, { id: NEW, name, slug: '' }] : terms}
        itemToStringLabel={(term: TermRef) => term.name}
        isItemEqualToValue={(a: TermRef, b: TermRef) => a.id === b.id}
        value={[...picked]}
        onValueChange={change}
        inputValue={text}
        onInputValueChange={setText}
        open={open && !full}
        onOpenChange={setOpen}
        onItemHighlighted={(_, { reason }) => {
          moved.current = reason !== 'none'
        }}
      >
        <Combobox.Chips
          ref={box}
          className="flex min-h-9 w-full cursor-text flex-wrap items-center gap-1.5 rounded-md border border-input px-1.5 py-1 shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
        >
          {picked.map((term) => (
            <Combobox.Chip
              key={term.id}
              className="inline-flex h-6 max-w-full items-center gap-0.5 rounded-md bg-muted ps-2 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="truncate">{term.name}</span>
              <Combobox.ChipRemove
                aria-label={`Remove ${term.name}`}
                className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <X aria-hidden="true" className="size-3" />
              </Combobox.ChipRemove>
            </Combobox.Chip>
          ))}
          <Combobox.Input
            id={id}
            aria-describedby={`${id}-hint`}
            // The post's undo leaves the text in here alone.
            data-own-undo
            className="h-6 min-w-24 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
            placeholder={
              full ? '' : picked.length > 0 && max === 1 ? 'Change it' : `Find or add a ${noun}`
            }
          />
          {adding && <Spinner aria-label={`Adding the ${noun}`} className="me-1" />}
        </Combobox.Chips>
        <Combobox.Portal>
          <Combobox.Positioner anchor={box} align="start" sideOffset={4} className="z-50">
            <Combobox.Popup className="max-h-64 w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-md bg-popover p-1 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95">
              <Combobox.List aria-label={TERM_COPY[kind].title}>
                {(term: TermRef) => (
                  <Combobox.Item
                    key={term.id}
                    value={term}
                    className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 wrap-anywhere outline-none select-none data-highlighted:bg-accent"
                  >
                    {term.id === NEW ? (
                      <>
                        <Plus aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                        Add “{term.name}”
                      </>
                    ) : (
                      <>
                        <span className="flex-1">{term.name}</span>
                        <Combobox.ItemIndicator>
                          <Check aria-hidden="true" className="size-4" />
                        </Combobox.ItemIndicator>
                      </>
                    )}
                  </Combobox.Item>
                )}
              </Combobox.List>
              <Combobox.Empty className="px-2 py-1.5 text-muted-foreground empty:hidden">
                {termsRead.isError
                  ? `Could not load ${plural}.`
                  : termsRead.isPending
                    ? `Loading ${plural}.`
                    : name
                      ? `Use a letter or a number to add a ${noun}, and ${NAME_MAX_LENGTH} characters or fewer.`
                      : `No ${plural} yet. Type a name to add one.`}
              </Combobox.Empty>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {full ? `A post can have at most ${max} ${plural}.` : hint}
      </p>
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}

/** Only what a post carries. The list's post counts would go stale in it. */
function refOf({ id, name, slug }: TermRef): TermRef {
  return { id, name, slug }
}
