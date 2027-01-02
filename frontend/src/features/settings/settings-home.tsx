import { Link, type LinkProps } from '@tanstack/react-router'
import {
  Building2,
  ChevronRight,
  Code,
  Folder,
  Key,
  KeyRound,
  Layers,
  TableProperties,
  Tags,
  type LucideIcon,
} from 'lucide-react'
import { Page, PageHeader } from '@/components/page'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia } from '@/components/ui/item'
import { useIsEditor } from '@/features/auth/admission'

interface Section {
  id: string
  heading: string
  /** Owners and admins only. Members cannot open these screens, so they do not see them. */
  editorsOnly?: boolean
  entries: Entry[]
}

interface Entry {
  title: string
  description: string
  icon: LucideIcon
  to: LinkProps['to']
  /** A short warning beside the title. */
  caution?: string
}

const SECTIONS: Section[] = [
  {
    id: 'settings-general',
    heading: 'General',
    entries: [
      {
        title: 'Organization',
        description: 'Your organization name, website, and logo.',
        icon: Building2,
        to: '/settings/organization',
      },
    ],
  },
  {
    id: 'settings-website',
    heading: 'Website',
    editorsOnly: true,
    entries: [
      {
        title: 'Integration key',
        description:
          'The key your website uses to read your content and send leads. Copy it or rotate it.',
        icon: KeyRound,
        to: '/settings/integration-key',
      },
      {
        title: 'Developers',
        description: 'A prompt for an AI agent and a short reference for connecting your site.',
        icon: Code,
        to: '/developers',
      },
    ],
  },
  {
    id: 'settings-blog',
    heading: 'Blog',
    entries: [
      {
        title: 'Categories',
        description: 'Topics that group your posts. Each post has one at most.',
        icon: Folder,
        to: '/settings/categories',
      },
      {
        title: 'Tags',
        description: 'Keywords that label your posts. A post can have many.',
        icon: Tags,
        to: '/settings/tags',
      },
    ],
  },
  {
    id: 'settings-leads',
    heading: 'Leads',
    entries: [
      {
        title: 'Lead fields',
        description: 'What a lead holds, and the order it reads in.',
        icon: TableProperties,
        to: '/settings/lead-fields',
      },
    ],
  },
  {
    id: 'settings-collections',
    heading: 'Collections',
    editorsOnly: true,
    entries: [
      {
        title: 'Collections',
        description: 'Content types of your own, such as team members, and what each one holds.',
        icon: Layers,
        to: '/settings/collections',
      },
    ],
  },
  {
    id: 'settings-advanced',
    heading: 'Advanced',
    editorsOnly: true,
    entries: [
      {
        title: 'Admin API keys',
        description: 'Keys for agents, scripts and servers that file drafts and read leads.',
        icon: Key,
        to: '/settings/api-keys',
        caution: 'Server-only',
      },
    ],
  },
]

export function SettingsHome() {
  const editor = useIsEditor()

  return (
    <Page narrow>
      <PageHeader
        title="Settings"
        description="Your organization, your website, your blog, and what a lead holds."
      />

      <div className="grid grid-cols-1 gap-8">
        {SECTIONS.filter((section) => editor || !section.editorsOnly).map((section) => (
          <section
            key={section.id}
            aria-labelledby={section.id}
            className="grid grid-cols-1 gap-3 md:grid-cols-[8rem_minmax(0,1fr)] md:gap-6"
          >
            <h2 id={section.id} className="text-sm font-medium md:pt-4">
              {section.heading}
            </h2>
            <Card className="gap-0 py-0">
              {section.entries.map((entry) => (
                <SettingsItem key={entry.title} {...entry} />
              ))}
            </Card>
          </section>
        ))}
      </div>
    </Page>
  )
}

function SettingsItem({ title, description, icon: Icon, to, caution }: Entry) {
  return (
    <Item className="relative flex-nowrap rounded-none border-0 border-border not-last:border-b hover:bg-muted/50">
      <ItemMedia
        variant="icon"
        className="size-9 translate-y-0! self-center! rounded-lg border bg-background text-muted-foreground"
      >
        <Icon aria-hidden="true" />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug font-medium">
          <h3>
            {/* The link's ::after covers the row, so the whole row is the target. */}
            <Link
              to={to}
              className="outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {title}
            </Link>
          </h3>
          {caution && <Badge variant="warning">{caution}</Badge>}
        </div>
        <ItemDescription className="line-clamp-none">{description}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
      </ItemActions>
    </Item>
  )
}
