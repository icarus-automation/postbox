import { cn } from 'cn'
import { useId, useRef, useState } from 'react'
import { FormField } from '@/components/form-field'
import { ImageDrop, ImageInput } from '@/components/image-drop'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { shownError } from '@/lib/api'
import { ALT_MAX_LENGTH, altFromFilename, imageProblem, uploadImage } from '../media'
import { IMAGE_TYPES, type PostImage } from '../posts'

interface ImageSlotProps {
  image: PostImage | null
  /** What the image is for, such as "Cover image". Tells one upload button from another. */
  label: string
  className?: string
  /** A new image, or null when it is taken out. */
  onImageChange: (image: PostImage | null) => void
  onAltChange: (altDraft: string) => void
  /** An upload started or ended, for a form that has to wait for it. */
  onBusyChange?: (busy: boolean) => void
}

/** A place for one image: an upload box while it is empty, then the image and its alt text. */
export function ImageSlot({
  image,
  label,
  className,
  onImageChange,
  onAltChange,
  onBusyChange,
}: ImageSlotProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File | undefined) {
    if (!file || uploading) return
    const problem = imageProblem(file)
    setError(problem)
    if (problem) return

    setUploading(true)
    onBusyChange?.(true)
    try {
      // Text typed for the last image goes along, so choosing the same file again keeps it.
      const alt = image?.altDraft?.trim() || altFromFilename(file.name)
      onImageChange(await uploadImage(file, alt))
    } catch (cause) {
      setError(shownError(cause, 'Could not save the image.'))
    } finally {
      setUploading(false)
      onBusyChange?.(false)
    }
  }

  const choose = (file: File | undefined) => void upload(file)

  const fileInput = (
    <ImageInput
      ref={input}
      types={IMAGE_TYPES}
      aria-label={`${image ? 'Replace' : 'Upload'} ${label.toLowerCase()}`}
      aria-describedby={error ? `${id}-error` : undefined}
      disabled={uploading}
      // With an image there is a button for this.
      tabIndex={image ? -1 : undefined}
      onChoose={choose}
    />
  )

  return (
    <div className={cn('grid grid-cols-1 gap-3', className)}>
      {image ? (
        <>
          <img
            src={image.url}
            alt={image.altDraft?.trim() || image.alt}
            className="max-h-80 w-full rounded-md border bg-muted/40 object-contain"
          />
          <FormField
            id={`${id}-alt`}
            label="Alt text"
            aside="Optional"
            hint={
              image.altDraft?.trim() === ''
                ? `Left blank, it stays “${image.alt}”.`
                : 'Read aloud, and shown if the image does not load.'
            }
          >
            {(control) => (
              <Input
                type="text"
                autoComplete="off"
                className="h-8"
                maxLength={ALT_MAX_LENGTH}
                placeholder={image.alt}
                value={image.altDraft ?? image.alt}
                onChange={(event) => onAltChange(event.target.value)}
                {...control}
              />
            )}
          </FormField>
          <div className="flex flex-wrap gap-2">
            {fileInput}
            <PendingButton
              type="button"
              variant="outline"
              size="sm"
              pending={uploading}
              pendingLabel="Uploading the image"
              onClick={() => input.current?.click()}
            >
              {uploading ? 'Uploading' : 'Replace image'}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={uploading}
              onClick={() => {
                setError(null)
                onImageChange(null)
              }}
            >
              Remove image
            </Button>
          </div>
        </>
      ) : (
        <ImageDrop
          compact
          title={uploading ? 'Uploading' : 'Upload an image'}
          formats="JPEG, PNG, WebP, GIF"
          pendingLabel={uploading ? 'Uploading the image' : undefined}
          onChoose={choose}
        >
          {fileInput}
        </ImageDrop>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  )
}
