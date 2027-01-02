import type { Ref } from 'react'
import { Field, FieldContent, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'

interface PublishedFieldProps {
  /** Whether the website shows it now, before anything is saved. */
  isLive: boolean
  ref: Ref<HTMLButtonElement>
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  onBlur: () => void
}

/** The switch at the foot of a dialog that puts something on the website with the save. */
export function PublishedField({ isLive, checked, ...props }: PublishedFieldProps) {
  return (
    <Field orientation="horizontal" className="rounded-lg border p-3">
      <FieldContent>
        <FieldLabel htmlFor="published">Published</FieldLabel>
        <FieldDescription id="published-hint" className="text-xs">
          {publishedHint(isLive, checked)}
        </FieldDescription>
      </FieldContent>
      <Switch id="published" aria-describedby="published-hint" checked={checked} {...props} />
    </Field>
  )
}

/** What saving does, from where it is now and where the switch is. */
function publishedHint(isLive: boolean, isPublished: boolean): string {
  if (isPublished) return isLive ? 'Your website shows it.' : 'Your website shows it once you save.'
  return isLive
    ? 'It goes back to a draft and leaves your website once you save.'
    : 'It stays a draft, and your website does not show it.'
}
