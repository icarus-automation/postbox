import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { workspaceName, type Workspace } from '@/features/auth/admission'
import { initials } from '@/lib/initials'

/** The workspace's logo, or its initials. The name always sits beside it. */
export function WorkspaceAvatar({ workspace }: { workspace: Workspace }) {
  return (
    <Avatar aria-hidden="true" className="rounded-lg after:rounded-lg">
      {workspace.logoUrl && (
        <AvatarImage src={workspace.logoUrl} alt="" className="rounded-lg bg-background" />
      )}
      <AvatarFallback className="rounded-lg bg-primary text-xs font-medium text-primary-foreground">
        {initials(workspaceName(workspace))}
      </AvatarFallback>
    </Avatar>
  )
}
