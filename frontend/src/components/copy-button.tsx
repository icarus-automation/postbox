import { Copy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'

interface CopyButtonProps {
  value: string
  /** The accessible name, which says what is copied: "Copy integration key". */
  label: string
  /** The toast on success: "Integration key copied". */
  confirmation: string
}

export function CopyButton({ value, label, confirmation }: CopyButtonProps) {
  const [failed, setFailed] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setFailed(false)
      toast.success(confirmation)
    } catch {
      setFailed(true)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" aria-label={label} onClick={() => void copy()}>
        <Copy aria-hidden="true" />
        Copy
      </Button>
      {failed && (
        <span role="alert" className="text-xs text-destructive-ink">
          Could not copy. Select the text and copy it.
        </span>
      )}
    </span>
  )
}
