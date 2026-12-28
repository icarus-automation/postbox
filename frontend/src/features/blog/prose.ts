import { isHttpUrl } from '@/lib/links'

export type ProseMark =
  { type: 'bold' } | { type: 'italic' } | { type: 'link'; attrs: { href: string } }

export type ProseInline =
  { type: 'text'; text: string; marks?: ProseMark[] } | { type: 'hardBreak' }

export interface ProseListItem {
  type: 'listItem'
  content: ProseNode[]
}

export interface ProseHeading {
  type: 'heading'
  attrs: { level: 1 | 2 | 3 }
  content?: ProseInline[]
}

export type ProseNode =
  | { type: 'paragraph'; content?: ProseInline[] }
  | ProseHeading
  | { type: 'blockquote'; content: ProseNode[] }
  | { type: 'bulletList' | 'orderedList'; content: ProseListItem[] }

export interface ProseDoc {
  type: 'doc'
  content: ProseNode[]
}

export const EMPTY_DOC: ProseDoc = { type: 'doc', content: [{ type: 'paragraph' }] }

/**
 * A document in the one shape the app keeps, holding only what the API stores.
 *
 * The API and TipTap write the same text differently. The API puts a link's address on the mark
 * itself, where TipTap finds nothing and would drop it. TipTap adds attributes the API throws
 * away. With one shape, text that did not change compares as equal.
 */
export function toProseDoc(raw: unknown): ProseDoc {
  const content = toNodes(childrenOf(raw))
  return content.length > 0 ? { type: 'doc', content } : EMPTY_DOC
}

type Raw = Record<string, unknown>

function asRecord(raw: unknown): Raw {
  return typeof raw === 'object' && raw !== null ? (raw as Raw) : {}
}

function childrenOf(raw: unknown): unknown[] {
  const { content } = asRecord(raw)
  return Array.isArray(content) ? content : []
}

function toNodes(raw: unknown[]): ProseNode[] {
  return raw.flatMap((item) => toNode(item) ?? [])
}

function toNode(raw: unknown): ProseNode | null {
  const { type, attrs, level } = asRecord(raw)
  switch (type) {
    case 'paragraph':
      return { type, ...inlineContent(raw) }
    case 'heading': {
      const size = asRecord(attrs).level ?? level
      return {
        type,
        attrs: { level: size === 1 || size === 2 ? size : 3 },
        ...inlineContent(raw),
      }
    }
    case 'blockquote':
      return { type, content: orParagraph(toNodes(childrenOf(raw))) }
    case 'bulletList':
    case 'orderedList': {
      const items = childrenOf(raw).map((item): ProseListItem => ({
        type: 'listItem',
        content: orParagraph(toNodes(childrenOf(item))),
      }))
      return items.length > 0 ? { type, content: items } : null
    }
    default:
      return null
  }
}

/** Quotes and list items cannot be empty in TipTap. */
function orParagraph(nodes: ProseNode[]): ProseNode[] {
  return nodes.length > 0 ? nodes : [{ type: 'paragraph' }]
}

function inlineContent(raw: unknown): { content?: ProseInline[] } {
  const content = childrenOf(raw).flatMap((item) => toInline(item) ?? [])
  return content.length > 0 ? { content } : {}
}

function toInline(raw: unknown): ProseInline | null {
  const { type, text, marks } = asRecord(raw)
  if (type === 'hardBreak') return { type }
  // TipTap does not allow a text node with no text.
  if (type !== 'text' || typeof text !== 'string' || text === '') return null

  const kept = Array.isArray(marks) ? marks.flatMap((mark) => toMark(mark) ?? []) : []
  return kept.length > 0 ? { type, text, marks: kept } : { type, text }
}

function toMark(raw: unknown): ProseMark | null {
  const { type, attrs, href } = asRecord(raw)
  if (type === 'bold' || type === 'italic') return { type }
  const address = asRecord(attrs).href ?? href
  return type === 'link' && isHttpUrl(address) ? { type, attrs: { href: address } } : null
}

/**
 * Whether the text has a heading in it. The editor's text has none, because headings are blocks
 * of their own, but a post written through the API as markdown can.
 */
export function hasHeading(doc: ProseDoc): boolean {
  const inNodes = (nodes: ProseNode[]): boolean =>
    nodes.some((node) => {
      if (node.type === 'heading') return true
      if (node.type === 'blockquote') return inNodes(node.content)
      if (node.type === 'paragraph') return false
      return node.content.some((item) => inNodes(item.content))
    })
  return inNodes(doc.content)
}

/** The same text with each heading as a bold paragraph. */
export function headingsToBold(doc: ProseDoc): ProseDoc {
  const inNodes = (nodes: ProseNode[]): ProseNode[] =>
    nodes.map((node): ProseNode => {
      if (node.type === 'heading') return boldParagraph(node)
      if (node.type === 'blockquote') return { ...node, content: inNodes(node.content) }
      if (node.type === 'paragraph') return node
      return {
        ...node,
        content: node.content.map((item) => ({ ...item, content: inNodes(item.content) })),
      }
    })
  return { type: 'doc', content: inNodes(doc.content) }
}

function boldParagraph({ content }: ProseHeading): ProseNode {
  if (!content) return { type: 'paragraph' }
  return {
    type: 'paragraph',
    content: content.map((inline) => {
      if (inline.type === 'hardBreak') return inline
      const others = (inline.marks ?? []).filter((mark) => mark.type !== 'bold')
      return { ...inline, marks: [{ type: 'bold' }, ...others] }
    }),
  }
}

export function plainText(content: ProseInline[] | undefined): string {
  return (content ?? []).map((inline) => (inline.type === 'text' ? inline.text : ' ')).join('')
}
