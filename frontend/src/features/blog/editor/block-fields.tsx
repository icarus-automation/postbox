import { cn } from 'cn'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { anchorProblem, splitAtHeadings } from '../post-document'
import { editBlock, replaceBlock, withAltDraft, type Change } from '../post-draft'
import type { Block, HeadingBlock, HeadingLevel, MediaTextBlock } from '../posts'
import { hasHeading, headingsToBold, type ProseDoc } from '../prose'
import { ProseView } from '../prose-view'
import { ImageSlot } from './image-slot'
import { RichTextEditor } from './rich-text-editor'

/** Changes the post. Quick edits with the same key undo in one step. */
export type Edit = (change: Change, key?: string) => void

export interface PostHistory {
  undo: () => void
  redo: () => void
}

interface BlockFieldsProps<B extends Block = Block> {
  block: B
  edit: Edit
  history: PostHistory
  /** Someone just added it, so it takes focus. */
  fresh: boolean
  /** The anchor the API holds for this heading. */
  savedAnchor: string | undefined
  /** Why the API refused the anchor on screen. */
  anchorRefusal: string | null
}

/** The controls for one block, whatever its kind. */
export function BlockFields(props: BlockFieldsProps) {
  const { block, edit } = props

  switch (block.kind) {
    case 'rich_text':
      return (
        <ProseField
          {...props}
          block={block}
          label="Text"
          onDocChange={(doc, html) =>
            edit(
              editBlock(block.id, 'rich_text', () => ({ doc, html })),
              `${block.id}:doc`,
            )
          }
          fix={{
            text: 'Headings are blocks of their own here.',
            button: 'Split into blocks',
            onFix: () => edit(replaceBlock(block.id, splitAtHeadings(block))),
          }}
        />
      )
    case 'heading':
      return <HeadingFields {...props} block={block} />
    case 'image':
      return (
        <ImageSlot
          image={block.image.media}
          label="Image"
          onImageChange={(media) =>
            edit(editBlock(block.id, 'image', () => ({ image: { media } })))
          }
          onAltChange={(altDraft) =>
            edit(
              editBlock(block.id, 'image', ({ image }) => ({
                image: { media: withAltDraft(image.media, altDraft) },
              })),
              `${block.id}:alt`,
            )
          }
        />
      )
    case 'media_text':
      return <MediaTextFields {...props} block={block} />
    case 'divider':
      return <hr className="my-2" />
  }
}

interface ProseFieldProps extends Pick<BlockFieldsProps, 'history' | 'fresh'> {
  block: { doc: ProseDoc }
  label: string
  onDocChange: (doc: ProseDoc, html: string) => void
  /** What to do about headings in the text, which the editor would throw away. */
  fix: { text: string; button: string; onFix: () => void }
}

/**
 * Text to edit. A post written through the API can have headings in it, which this editor does
 * not take. Such text shows as it is, and nothing changes until someone asks for it.
 */
function ProseField({ block, label, history, fresh, onDocChange, fix }: ProseFieldProps) {
  if (hasHeading(block.doc)) {
    return (
      <div className="grid grid-cols-1 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-info px-3 py-2 text-info-ink">
          <p>This text has headings in it. {fix.text}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-foreground"
            onClick={fix.onFix}
          >
            {fix.button}
          </Button>
        </div>
        <ProseView doc={block.doc} />
      </div>
    )
  }
  return (
    <RichTextEditor
      doc={block.doc}
      label={label}
      autoFocus={fresh}
      onChange={onDocChange}
      onUndo={history.undo}
      onRedo={history.redo}
    />
  )
}

const LEVELS: { level: HeadingLevel; label: string; className: string }[] = [
  { level: 1, label: 'Large', className: 'text-2xl md:text-2xl' },
  { level: 2, label: 'Medium', className: 'text-xl md:text-xl' },
  { level: 3, label: 'Small', className: 'text-lg md:text-lg' },
]

function HeadingFields({
  block,
  edit,
  fresh,
  savedAnchor,
  anchorRefusal,
}: BlockFieldsProps<HeadingBlock>) {
  const [open, setOpen] = useState(false)
  const anchor = block.anchor?.trim() ?? ''
  const error = anchorProblem(block, savedAnchor) ?? anchorRefusal
  const change = (field: Partial<HeadingBlock>, key?: string) =>
    edit(
      editBlock(block.id, 'heading', () => field),
      key && `${block.id}:${key}`,
    )

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-end gap-3">
        <FormField id={`heading-text-${block.id}`} label="Heading">
          {(control) => (
            <Input
              type="text"
              autoComplete="off"
              maxLength={200}
              autoFocus={fresh}
              className={cn(
                'h-11 font-semibold tracking-tight',
                LEVELS.find(({ level }) => level === block.level)?.className,
              )}
              value={block.text}
              onChange={(event) => change({ text: event.target.value }, 'text')}
              {...control}
            />
          )}
        </FormField>
        <FormField id={`heading-size-${block.id}`} label="Size">
          {({ id }) => (
            <Select
              value={String(block.level)}
              onValueChange={(value) => change({ level: Number(value) as HeadingLevel })}
            >
              <SelectTrigger id={id} className="w-full data-[size=default]:h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {LEVELS.map(({ level, label }) => (
                  <SelectItem key={level} value={String(level)}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>

      {/* An error opens it, or nobody would see what is wrong. */}
      <Collapsible open={open || error !== null} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="group/advanced -ms-2 text-muted-foreground"
          >
            <ChevronRight
              aria-hidden="true"
              className="transition-transform group-data-[state=open]/advanced:rotate-90"
            />
            Advanced
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">
          <FormField
            id={`heading-anchor-${block.id}`}
            label="Anchor"
            error={error}
            hint={
              anchor ? (
                <span className="font-mono break-all">#{anchor}</span>
              ) : savedAnchor ? (
                `Left blank, it stays #${savedAnchor}.`
              ) : (
                'Leave this blank and it is made from the heading.'
              )
            }
          >
            {(control) => (
              <Input
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="font-mono"
                value={block.anchor ?? ''}
                onChange={(event) => change({ anchor: event.target.value }, 'anchor')}
                {...control}
              />
            )}
          </FormField>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

const SIDES = [
  { side: 'image_left', label: 'Left' },
  { side: 'image_right', label: 'Right' },
] as const

function MediaTextFields({ block, edit, history }: BlockFieldsProps<MediaTextBlock>) {
  const change = (
    fields: (block: MediaTextBlock) => Partial<MediaTextBlock>,
    key?: 'heading' | 'doc' | 'alt',
  ) => edit(editBlock(block.id, 'media_text', fields), key && `${block.id}:${key}`)

  return (
    <div className="grid grid-cols-1 gap-4">
      <div role="group" aria-label="Image position" className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">Image on the</span>
        <div className="inline-flex h-8 items-center rounded-lg bg-muted p-1">
          {SIDES.map(({ side, label }) => (
            <button
              key={side}
              type="button"
              aria-pressed={block.side === side}
              className="h-full rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
              onClick={() => {
                if (block.side !== side) change(() => ({ side }))
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        <ImageSlot
          image={block.image.media}
          label="Image"
          className={cn(block.side === 'image_right' && 'md:order-last')}
          onImageChange={(media) => change(() => ({ image: { media } }))}
          onAltChange={(altDraft) =>
            change(({ image }) => ({ image: { media: withAltDraft(image.media, altDraft) } }), 'alt')
          }
        />
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <FormField id={`media-heading-${block.id}`} label="Heading" aside="Optional">
            {(control) => (
              <Input
                type="text"
                autoComplete="off"
                maxLength={200}
                value={block.heading ?? ''}
                onChange={(event) =>
                  change(() => ({ heading: event.target.value || null }), 'heading')
                }
                {...control}
              />
            )}
          </FormField>
          <ProseField
            block={block}
            label="Section text"
            history={history}
            fresh={false}
            onDocChange={(doc, html) => change(() => ({ doc, html }), 'doc')}
            fix={{
              text: 'Beside an image, they can only be bold text.',
              button: 'Make them bold',
              onFix: () => change(({ doc }) => ({ doc: headingsToBold(doc) })),
            }}
          />
        </div>
      </div>
    </div>
  )
}
