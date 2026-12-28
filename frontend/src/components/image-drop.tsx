import { cn } from 'cn'
import { ImageUp } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Spinner } from '@/components/ui/spinner'

interface ImageInputProps extends Omit<ComponentProps<'input'>, 'type' | 'accept' | 'onChange'> {
  types: readonly string[]
  onChoose: (file: File | undefined) => void
}

/** The browser's file picker, for one image. It is out of sight, so a label or button opens it. */
export function ImageInput({ types, onChoose, ...props }: ImageInputProps) {
  return (
    <input
      {...props}
      type="file"
      className="sr-only"
      accept={types.join(',')}
      onChange={(event) => {
        onChoose(event.target.files?.[0])
        // Lets someone choose the same file again.
        event.target.value = ''
      }}
    />
  )
}

interface ImageDropProps {
  title: string
  /** The kinds of file it takes, such as "PNG, JPG". */
  formats: string
  compact?: boolean
  /** The image there is now, in place of the icon. */
  picture?: ReactNode
  /** What a screen reader hears while the image uploads. */
  pendingLabel?: string | undefined
  onChoose: (file: File | undefined) => void
  /** The `ImageInput` that a click opens. */
  children: ReactNode
}

/** A box to drop an image on, or to click for the file picker. */
export function ImageDrop({
  title,
  formats,
  compact = false,
  picture,
  pendingLabel,
  onChoose,
  children,
}: ImageDropProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center rounded-lg border border-dashed border-input p-4 transition-colors hover:border-ring hover:bg-muted/50 has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
        compact ? 'gap-3' : 'gap-4',
      )}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        onChoose(event.dataTransfer.files[0])
      }}
    >
      {picture ?? (
        <span
          className={cn(
            'flex shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground',
            compact ? 'size-10' : 'size-12',
          )}
        >
          {pendingLabel ? (
            <Spinner aria-label={pendingLabel} />
          ) : (
            <ImageUp aria-hidden="true" className="size-5" />
          )}
        </span>
      )}
      <span className="grid min-w-0 gap-0.5 text-sm">
        <span className="font-medium">{title}</span>
        <span className={cn('text-muted-foreground', compact && 'text-xs')}>
          Drag & drop or <span className="underline underline-offset-4">browse</span>. {formats} up
          to 5MB.
        </span>
      </span>
      {children}
    </label>
  )
}
