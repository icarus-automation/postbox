import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { errorMessage } from '@/lib/api'
import { leadStatus, type Lead } from './leads'
import { saveLeadStatus } from './leads-api'

/**
 * Shows a picked status at once and saves it. A status picked while another is being saved
 * waits its turn, so the API always ends up with the last one. When a save fails, the lead
 * goes back to the last status the API confirmed.
 */
export function useLeadStatus(lead: Lead) {
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const wanted = useRef<string | null>(null)
  const saving = useRef(false)

  async function changeStatus(status: string) {
    wanted.current = status
    setPicked(status)
    setError(null)
    if (saving.current) return

    saving.current = true
    let saved = leadStatus(lead)
    try {
      while (wanted.current !== saved) {
        saved = leadStatus(await saveLeadStatus(queryClient, lead.id, wanted.current))
      }
      toast.success('Status saved')
    } catch (cause) {
      setError(errorMessage(cause, 'Could not save status. Try again.'))
    } finally {
      saving.current = false
      setPicked(null)
    }
  }

  return { status: picked ?? leadStatus(lead), error, changeStatus }
}
