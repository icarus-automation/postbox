import type { ReactNode } from 'react'
import { FormField } from '@/components/form-field'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { setFields, withAltDraft } from '../post-draft'
import { MAX_TAGS, type PostContent } from '../posts'
import type { Edit } from './block-fields'
import { ImageSlot } from './image-slot'
import { TermPicker } from './term-picker'

/** Everything about a post that is not its writing. */
export function PostSettings({ content, edit }: { content: PostContent; edit: Edit }) {
  const { category, tags } = content

  return (
    <aside aria-label="Post settings" className="grid min-w-0 grid-cols-1 gap-6">
      <Section title="Organize">
        <TermPicker
          kind="category"
          label="Category"
          hint="A post has one category at most."
          picked={category ? [category] : []}
          max={1}
          onPick={(term) => edit(setFields({ category: term }))}
          onRemove={() => edit(setFields({ category: null }))}
        />
        <TermPicker
          kind="tag"
          label="Tags"
          hint="Backspace in the box removes the last one."
          picked={tags}
          max={MAX_TAGS}
          onPick={(term) =>
            edit((post) =>
              post.tags.some((tag) => tag.id === term.id)
                ? post
                : { ...post, tags: [...post.tags, term] },
            )
          }
          onRemove={(term) =>
            edit((post) => ({ ...post, tags: post.tags.filter((tag) => tag.id !== term.id) }))
          }
        />
      </Section>

      <Section title="Summary">
        <FormField
          id="post-excerpt"
          label="Excerpt"
          aside={`${content.excerpt.length}/500`}
          hint="Shown in post lists on your site."
        >
          {(control) => (
            <Textarea
              rows={3}
              maxLength={500}
              value={content.excerpt}
              onChange={(event) => edit(setFields({ excerpt: event.target.value }), 'excerpt')}
              {...control}
            />
          )}
        </FormField>
      </Section>

      <Section title="Cover image">
        <ImageSlot
          image={content.coverImage}
          label="Cover image"
          onImageChange={(coverImage) => edit(setFields({ coverImage }))}
          onAltChange={(altDraft) =>
            edit(
              (post) => ({ ...post, coverImage: withAltDraft(post.coverImage, altDraft) }),
              'cover:alt',
            )
          }
        />
      </Section>

      <Section
        title="Search & sharing"
        description="Leave these blank to use the title and summary."
      >
        <FormField id="post-meta-title" label="Search title">
          {(control) => (
            <Input
              type="text"
              autoComplete="off"
              maxLength={200}
              value={content.metaTitle}
              onChange={(event) => edit(setFields({ metaTitle: event.target.value }), 'metaTitle')}
              {...control}
            />
          )}
        </FormField>
        <FormField id="post-meta-description" label="Search description">
          {(control) => (
            <Textarea
              rows={3}
              maxLength={500}
              value={content.metaDescription}
              onChange={(event) =>
                edit(setFields({ metaDescription: event.target.value }), 'metaDescription')
              }
              {...control}
            />
          )}
        </FormField>
        <div className="grid grid-cols-1 gap-2">
          <p className="font-medium">Social image</p>
          <p className="text-xs text-muted-foreground">Shown when this post is shared.</p>
          <ImageSlot
            image={content.ogImage}
            label="Social image"
            onImageChange={(ogImage) => edit(setFields({ ogImage }))}
            onAltChange={(altDraft) =>
              edit(
                (post) => ({ ...post, ogImage: withAltDraft(post.ogImage, altDraft) }),
                'social:alt',
              )
            }
          />
        </div>
      </Section>
    </aside>
  )
}

interface SectionProps {
  title: string
  description?: string
  children: ReactNode
}

function Section({ title, description, children }: SectionProps) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="gap-5">{children}</CardContent>
    </Card>
  )
}
