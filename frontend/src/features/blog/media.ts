import { api } from '@/lib/api'
import { imagesOf, unsavedAlt } from './post-document'
import { IMAGE_TYPES, type ImageType, type MediaRef, type PostContent, type PostImage } from './posts'

/** The API refuses anything larger. */
const MAX_IMAGE_BYTES = 5_000_000

export const ALT_MAX_LENGTH = 500

interface UploadTicket {
  uploadUrl: string
  storageKey: string
  headers: Record<string, string>
}

/** The files uploaded on this visit, by image id. `storeAltEdits` needs the bytes again. */
const files = new Map<string, Blob>()

/** What is wrong with a file someone chose, or null when it can be uploaded. */
export function imageProblem(file: File): string | null {
  if (!isImageType(file.type)) return 'Use a JPEG, PNG, WebP, or GIF.'
  if (file.size < 1 || file.size > MAX_IMAGE_BYTES) return 'Use an image under 5 MB.'
  return null
}

function isImageType(type: string): type is ImageType {
  return (IMAGE_TYPES as readonly string[]).includes(type)
}

/** Alt text for an image nobody has described. The API does not store one without any. */
export function altFromFilename(name: string): string {
  const words = name
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[\s_.-]+/g, ' ')
    .trim()
    .slice(0, ALT_MAX_LENGTH)
  return /[\p{L}\p{N}]/u.test(words) ? words : 'Image'
}

/** Puts the file in storage, then has the API record it. */
export async function uploadImage(file: Blob, alt: string): Promise<MediaRef> {
  const ticket = await api<UploadTicket>('/media/uploads', {
    method: 'POST',
    body: { contentType: file.type, byteSize: file.size },
  })

  // Storage is another host. The signed address is the permission, and the session stays home.
  const stored = await fetch(ticket.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: ticket.headers,
    credentials: 'omit',
  })
  if (!stored.ok) throw new Error('Could not upload the image. Try again.')

  const image = await api<MediaRef>('/media/confirm', {
    method: 'POST',
    body: { storageKey: ticket.storageKey, alt, ...(await measure(file)) },
  })
  files.set(image.id, file)
  return image
}

/** The picture's size in pixels, or nothing when this browser cannot read the file. */
async function measure(file: Blob): Promise<{ width: number; height: number } | null> {
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = bitmap
    bitmap.close()
    return { width, height }
  } catch {
    return null
  }
}

/** Stored images that take the place of ones with edited alt text. */
export type StoredImages = ReadonlyMap<string, MediaRef>

function altEditKey(image: PostImage, alt: string): string {
  return `${image.id} ${alt}`
}

/**
 * Stores an image's new alt text, as a copy of the image to use in its place.
 *
 * The API sets an image's alt text once, when the upload is confirmed. No route changes it, and
 * confirming again gives back the old text. So the same picture is uploaded once more.
 */
export async function storeWithAlt(image: PostImage, alt: string): Promise<MediaRef> {
  return uploadImage(await readImage(image), alt)
}

/** Stores the alt text people edited in a post since the last save. */
export async function storeAltEdits(
  content: PostContent,
): Promise<{ stored: StoredImages; failed: PostImage[] }> {
  const edits = new Map<string, { image: PostImage; alt: string }>()
  for (const image of imagesOf(content)) {
    const alt = unsavedAlt(image)
    if (alt !== null) edits.set(altEditKey(image, alt), { image, alt })
  }

  const stored = new Map<string, MediaRef>()
  const failed: PostImage[] = []
  await Promise.all(
    [...edits].map(async ([key, { image, alt }]) => {
      try {
        stored.set(key, await storeWithAlt(image, alt))
      } catch {
        failed.push(image)
      }
    }),
  )
  return { stored, failed }
}

/** The picture's bytes. After a reload they come from its public address, if its host lets them. */
async function readImage(image: PostImage): Promise<Blob> {
  const file = files.get(image.id)
  if (file) return file

  // Not from the cache. The page's own <img> put a copy there that scripts may not read.
  const response = await fetch(image.url, { credentials: 'omit', cache: 'no-store' })
  if (!response.ok) throw new Error('The image could not be read')
  return new Blob([await response.arrayBuffer()], { type: image.contentType })
}

/** The post with each edited image swapped for the copy that has its new alt text. */
export function withStoredImages(content: PostContent, stored: StoredImages): PostContent {
  if (stored.size === 0) return content

  function swap(image: PostImage | null): PostImage | null {
    const alt = image && unsavedAlt(image)
    return (alt && stored.get(altEditKey(image, alt))) || image
  }

  return {
    ...content,
    coverImage: swap(content.coverImage),
    ogImage: swap(content.ogImage),
    blocks: content.blocks.map((block) =>
      'image' in block ? { ...block, image: { media: swap(block.image.media) } } : block,
    ),
  }
}
