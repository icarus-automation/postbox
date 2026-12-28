import { useRef, useState } from 'react'
import { ImageDrop, ImageInput } from '@/components/image-drop'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'

const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_LOGO_BYTES = 5_000_000

interface LogoFieldProps {
  /** The file chosen but not saved yet. */
  file: File | null
  /** The logo the workspace has now. */
  currentUrl?: string | null
  onChoose: (file: File) => void
  /** Drops the chosen file, or the current logo. */
  onRemove: () => void
}

export function LogoField({ file, currentUrl, onChoose, onRemove }: LogoFieldProps) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  function choose(next: File | undefined) {
    if (!next) return
    if (!LOGO_TYPES.includes(next.type) || next.size < 1 || next.size > MAX_LOGO_BYTES) {
      setError('Use a PNG, JPG, WebP, or GIF up to 5MB.')
      return
    }
    setError(null)
    onChoose(next)
  }

  function remove() {
    setError(null)
    onRemove()
    // The button is about to go, so focus moves to the control that replaces it.
    input.current?.focus()
  }

  return (
    <div className="grid grid-cols-1 gap-1.5">
      <div className="flex items-baseline justify-between text-sm leading-snug">
        <span className="font-medium">Organization logo</span>
        <span className="text-xs text-muted-foreground">Optional</span>
      </div>

      <ImageDrop
        title="Upload your company logo"
        formats="PNG, JPG, WebP, GIF"
        picture={
          currentUrl && !file ? (
            <img
              src={currentUrl}
              alt="Current logo"
              className="size-12 shrink-0 rounded-lg border object-cover"
            />
          ) : null
        }
        onChoose={choose}
      >
        <ImageInput
          ref={input}
          types={LOGO_TYPES}
          aria-describedby={error ? 'logo-error' : undefined}
          onChoose={choose}
        />
      </ImageDrop>

      {error && <FieldError id="logo-error">{error}</FieldError>}

      {(file || currentUrl) && (
        <div className="flex items-center justify-between gap-3">
          <span role="status" className="min-w-0 truncate text-sm">
            {file?.name}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={remove}>
            Remove logo
          </Button>
        </div>
      )}
    </div>
  )
}
