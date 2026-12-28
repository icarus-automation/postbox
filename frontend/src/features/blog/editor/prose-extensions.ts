import type { Editor } from '@tiptap/core'
import Blockquote from '@tiptap/extension-blockquote'
import Bold from '@tiptap/extension-bold'
import Document from '@tiptap/extension-document'
import HardBreak from '@tiptap/extension-hard-break'
import Italic from '@tiptap/extension-italic'
import Link from '@tiptap/extension-link'
import { BulletList, ListItem, OrderedList } from '@tiptap/extension-list'
import Paragraph from '@tiptap/extension-paragraph'
import Text from '@tiptap/extension-text'
import { UndoRedo, type UndoRedoOptions } from '@tiptap/extensions'
import { Selection } from '@tiptap/pm/state'
import { isHttpUrl } from '@/lib/links'
import type { ProseDoc } from '../prose'

interface PostHistoryOptions extends UndoRedoOptions {
  onUndo: () => void
  onRedo: () => void
}

/**
 * TipTap's history (`UndoRedo` in version 3) with its shortcuts and commands, over the post's
 * history instead of one of its own. A history in each text block could not tell whether the
 * last change was to its text, to another block, or to their order.
 */
const PostHistory = UndoRedo.extend<PostHistoryOptions>({
  addCommands() {
    // Without `dispatch`, someone only asks whether the command could run.
    return {
      undo:
        () =>
        ({ dispatch }) => {
          if (dispatch) this.options.onUndo()
          return true
        },
      redo:
        () =>
        ({ dispatch }) => {
          if (dispatch) this.options.onRedo()
          return true
        },
    }
  },
  addProseMirrorPlugins: () => [],
})

/** Everything the API stores in a text, and nothing else. Headings are blocks of their own. */
export function proseExtensions(history: { onUndo: () => void; onRedo: () => void }) {
  return [
    Document,
    Paragraph,
    Text,
    Bold,
    Italic,
    Link.extend({
      // Pasted text stays text. Pasting an address over selected words still links them.
      addPasteRules: () => [],
    }).configure({
      openOnClick: false,
      autolink: false,
      defaultProtocol: 'https',
      isAllowedUri: (url) => isHttpUrl(url),
      shouldAutoLink: (url) => isHttpUrl(url),
    }),
    BulletList,
    // The API keeps no start number, so a list that looks like it starts at 3 would not.
    OrderedList.extend({ addAttributes: () => ({}) }),
    ListItem,
    HardBreak,
    Blockquote,
    PostHistory.configure(history),
  ]
}

/**
 * Shows another document in an editor that is already open, without telling it that someone
 * typed. Only the part that differs is replaced, so the cursor lands where the change was.
 */
export function showDoc(editor: Editor, doc: ProseDoc): void {
  const { state, view } = editor
  const next = state.schema.nodeFromJSON(doc)
  const start = state.doc.content.findDiffStart(next.content)
  const end = state.doc.content.findDiffEnd(next.content)
  if (start === null || !end) return

  // In repeated text, such as "aa" from "a", the two searches can pass each other.
  const overlap = Math.max(0, start - Math.min(end.a, end.b))
  const nextEnd = end.b + overlap

  let { tr } = state
  tr.replace(start, end.a + overlap, next.slice(start, nextEnd))
  if (!tr.doc.eq(next)) {
    // The part that differs does not fit by itself, such as half of a list.
    tr = state.tr.replaceWith(0, state.doc.content.size, next.content)
  }
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(nextEnd, tr.doc.content.size)), -1))
  view.dispatch(tr.setMeta('preventUpdate', true))
}
