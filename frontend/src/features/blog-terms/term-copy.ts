import { countPosts, type TermKind } from './blog-terms'

interface TermCopy {
  title: string
  noun: string
  plural: string
  intro: string
  /** What deleting one does to the posts that use it. */
  afterDelete: (postCount: number) => string
}

export const TERM_COPY: Record<TermKind, TermCopy> = {
  category: {
    title: 'Categories',
    noun: 'category',
    plural: 'categories',
    intro:
      'Topics that group your posts. A post has one category at most, and your site can list the posts in each.',
    afterDelete: (count) =>
      count === 0
        ? 'No posts use it.'
        : `${countPosts(count)} in it ${count === 1 ? 'stays' : 'stay'} on your blog, without a category.`,
  },
  tag: {
    title: 'Tags',
    noun: 'tag',
    plural: 'tags',
    intro:
      'Keywords that label your posts. A post can have as many tags as it needs, and your site can list the posts with each.',
    afterDelete: (count) =>
      count === 0
        ? 'No posts use it.'
        : `${countPosts(count)} with it ${count === 1 ? 'stays' : 'stay'} on your blog, without this tag.`,
  },
}
