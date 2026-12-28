import type { ReactNode } from 'react'
import type { ProseDoc, ProseInline, ProseNode } from './prose'

/** A document as it reads on the site. Built from elements, so no HTML from anywhere is trusted. */
export function ProseView({ doc }: { doc: ProseDoc }) {
  return <div className="post-prose">{doc.content.map(renderNode)}</div>
}

/* Nothing here changes in place, so each node's position is a good enough key. */

function renderNode(node: ProseNode, key: number): ReactNode {
  switch (node.type) {
    case 'paragraph':
      return <p key={key}>{node.content?.map(renderInline)}</p>
    case 'heading': {
      const Heading = `h${node.attrs.level}` as const
      return <Heading key={key}>{node.content?.map(renderInline)}</Heading>
    }
    case 'blockquote':
      return <blockquote key={key}>{node.content.map(renderNode)}</blockquote>
    case 'bulletList':
    case 'orderedList': {
      const List = node.type === 'bulletList' ? 'ul' : 'ol'
      return (
        <List key={key}>
          {node.content.map((item, index) => (
            <li key={index}>{item.content.map(renderNode)}</li>
          ))}
        </List>
      )
    }
  }
}

function renderInline(inline: ProseInline, key: number): ReactNode {
  if (inline.type === 'hardBreak') return <br key={key} />

  const marked = (inline.marks ?? []).reduceRight<ReactNode>((children, mark) => {
    if (mark.type === 'bold') return <strong>{children}</strong>
    if (mark.type === 'italic') return <em>{children}</em>
    return (
      <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    )
  }, inline.text)
  return <span key={key}>{marked}</span>
}
