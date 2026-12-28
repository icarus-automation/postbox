import { Heading, Image, Minus, PanelLeft, Type, type LucideIcon } from 'lucide-react'
import type { BlockKind } from '../posts'

/** What each kind of block is called, in the order the menu offers them. */
export const BLOCK_KINDS: Record<BlockKind, { label: string; icon: LucideIcon }> = {
  rich_text: { label: 'Text', icon: Type },
  heading: { label: 'Heading', icon: Heading },
  image: { label: 'Image', icon: Image },
  media_text: { label: 'Image and text', icon: PanelLeft },
  divider: { label: 'Divider', icon: Minus },
}

export const BLOCK_MENU = Object.keys(BLOCK_KINDS) as BlockKind[]
