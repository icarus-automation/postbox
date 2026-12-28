import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
  type UseEditorOptions,
} from '@tiptap/react'
import {
  Bold,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  TextQuote,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { toProseDoc, type ProseDoc } from '../prose'
import { proseExtensions, showDoc } from './prose-extensions'
import { webAddress } from './web-address'

interface RichTextEditorProps {
  doc: ProseDoc
  /** What a screen reader calls the text box. */
  label: string
  /** Takes focus as it opens, because someone just added it. */
  autoFocus?: boolean
  onChange: (doc: ProseDoc, html: string) => void
  onUndo: () => void
  onRedo: () => void
}

export function RichTextEditor({
  doc,
  label,
  autoFocus = false,
  onChange,
  onUndo,
  onRedo,
}: RichTextEditorProps) {
  // What the editor shows. The post gets it on each edit and hands it back, and showing it
  // again would move the cursor. Anything else in `doc` came from an undo or a save.
  const shown = useRef(doc)
  // The editor takes these as it opens. The history they reach never changes.
  const [setup] = useState<UseEditorOptions>(() => ({
    extensions: proseExtensions({ onUndo, onRedo }),
    content: doc,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: 'post-prose min-h-28 px-3 py-2.5 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
      },
    },
  }))

  const editor = useEditor({
    ...setup,
    onUpdate: ({ editor: current }) => {
      shown.current = toProseDoc(current.getJSON())
      onChange(shown.current, current.getHTML())
    },
  })

  useEffect(() => {
    if (doc === shown.current) return
    shown.current = doc
    showDoc(editor, doc)
  }, [editor, doc])

  return (
    <div className="overflow-hidden rounded-md border border-input bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
      <Toolbar editor={editor} label={label} />
      <EditorContent editor={editor} />
    </div>
  )
}

function Toolbar({ editor, label }: { editor: Editor; label: string }) {
  const active = useEditorState({
    editor,
    selector: () => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      blockquote: editor.isActive('blockquote'),
      link: editor.isActive('link'),
    }),
  })
  const chain = () => editor.chain().focus()

  return (
    <div
      role="toolbar"
      aria-label={`${label} formatting`}
      className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1"
    >
      <ToolbarButton
        icon={Bold}
        label="Bold"
        active={active.bold}
        onClick={() => chain().toggleBold().run()}
      />
      <ToolbarButton
        icon={Italic}
        label="Italic"
        active={active.italic}
        onClick={() => chain().toggleItalic().run()}
      />
      <ToolbarButton
        icon={List}
        label="Bulleted list"
        active={active.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      />
      <ToolbarButton
        icon={ListOrdered}
        label="Numbered list"
        active={active.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      />
      <ToolbarButton
        icon={TextQuote}
        label="Quote"
        active={active.blockquote}
        onClick={() => chain().toggleBlockquote().run()}
      />
      <LinkButton editor={editor} active={active.link} />
    </div>
  )
}

const TOOL = 'text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground'

interface ToolbarButtonProps {
  icon: LucideIcon
  label: string
  active: boolean
  onClick: () => void
}

function ToolbarButton({ icon: Icon, label, active, onClick }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={TOOL}
      // Keeps the selection in the text while the button is pressed.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

function LinkButton({ editor, active }: { editor: Editor; active: boolean }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string | null>(null)

  function toggle(next: boolean) {
    if (next) {
      const { href } = editor.getAttributes('link') as { href?: unknown }
      setAddress(typeof href === 'string' ? href : '')
      setError(null)
    }
    setOpen(next)
  }

  function apply(event: SyntheticEvent) {
    event.preventDefault()
    if (editor.state.selection.empty && !active) {
      setError('Select the words you want to link.')
      return
    }
    const href = webAddress(address)
    if (!href) {
      setError('Use a web address, like https://example.com.')
      return
    }
    editor.chain().extendMarkRange('link').setLink({ href }).run()
    setOpen(false)
  }

  function remove() {
    editor.chain().extendMarkRange('link').unsetLink().run()
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Link"
          title="Link"
          aria-pressed={active}
          className={TOOL}
        >
          <LinkIcon aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Link"
        onCloseAutoFocus={(event) => {
          // Back to the words and not to the button, so typing goes on.
          event.preventDefault()
          editor.commands.focus()
        }}
      >
        <form className="grid gap-3" noValidate onSubmit={apply}>
          <FormField id={id} label="Web address" error={error}>
            {(control) => (
              <Input
                type="url"
                autoComplete="off"
                placeholder="https://example.com"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                {...control}
              />
            )}
          </FormField>
          <div className="flex justify-end gap-2">
            {active && (
              <Button type="button" variant="ghost" size="sm" onClick={remove}>
                Remove link
              </Button>
            )}
            <Button type="submit" size="sm">
              Apply
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
