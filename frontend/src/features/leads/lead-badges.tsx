import { cn } from 'cn'
import { Bot, Globe } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Badge } from '@/components/ui/badge'
import { statusLabel, type LeadChannel } from './leads'

/** Tones for the statuses the API ships. Any other gets a plain outline. */
const TONES = new Map<string, ComponentProps<typeof Badge>['variant']>([
  ['new', 'info'],
  ['contacted', 'warning'],
  ['qualified', 'success'],
])

const DOTS = new Map([
  ['new', 'bg-info-ink'],
  ['contacted', 'bg-warning-ink'],
  ['qualified', 'bg-success-ink'],
])

function StatusDot({ status }: { status: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('size-1.5 shrink-0 rounded-full', DOTS.get(status) ?? 'bg-muted-foreground')}
    />
  )
}

export function LeadStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={TONES.get(status) ?? 'outline'} className="gap-1.5">
      <StatusDot status={status} />
      {statusLabel(status)}
    </Badge>
  )
}

/** A status as a choice in a list, where a filled badge would look pressed. */
export function LeadStatusOption({ status }: { status: string }) {
  return (
    <span className="flex items-center gap-2">
      <StatusDot status={status} />
      {statusLabel(status)}
    </span>
  )
}

interface LeadChannelBadgeProps {
  channel: LeadChannel
  nowInbound?: boolean
}

/** Where a lead came from. Plain text with an icon, so nobody takes it for a status. */
export function LeadChannelBadge({ channel, nowInbound = false }: LeadChannelBadgeProps) {
  const Icon = channel === 'form' ? Globe : Bot

  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Icon aria-hidden="true" className="size-3.5" />
        <span>
          <span className="sr-only">Channel: </span>
          {channel === 'form' ? 'Form' : 'Agent'}
        </span>
      </span>
      {nowInbound && <Badge>Now inbound</Badge>}
    </span>
  )
}
