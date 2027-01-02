import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpDown } from 'lucide-react'
import { toast } from 'sonner'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LIST_ORDER_NAMES, type ListOrder } from '@/features/publishing/publication'
import { errorMessage } from '@/lib/api'
import {
  refreshTestimonials,
  saveTestimonialOrder,
  testimonialSettingsQuery,
} from './testimonials-api'

/** How testimonials are ordered, here and on the website. It saves as soon as someone picks. */
export function TestimonialOrderSelect({ order }: { order: ListOrder }) {
  const queryClient = useQueryClient()
  const { mutate, isPending, variables } = useMutation({
    mutationFn: saveTestimonialOrder,
    onSuccess: async (settings) => {
      // The lists first. The page reads them by order, and an old one would show for a moment.
      await refreshTestimonials(queryClient)
      queryClient.setQueryData(testimonialSettingsQuery.queryKey, settings)
      toast.success(
        settings.order === 'manual'
          ? 'Drag testimonials into the order you want'
          : 'Your website shows the newest testimonials first',
      )
    },
    onError: (error) => {
      toast.error(errorMessage(error, 'Could not change the order. Try again.'))
    },
  })

  return (
    <Select
      value={isPending ? variables : order}
      onValueChange={(next) => mutate(next as ListOrder)}
      disabled={isPending}
    >
      <SelectTrigger aria-label="Order on your website" className="w-full sm:w-44">
        <ArrowUpDown aria-hidden="true" className="text-muted-foreground" />
        <span className="flex-1 text-start">
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {Object.entries(LIST_ORDER_NAMES).map(([value, name]) => (
          <SelectItem key={value} value={value}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
