import { Link } from '@tanstack/react-router'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { useAdmitted, workspaceName } from '@/features/auth/admission'
import { BLOG, LEADS, SETTINGS, TESTIMONIALS } from './nav-items'
import { WorkspaceAvatar } from './workspace-avatar'

/** The bar at the top on phones. Its button opens the sidebar, with the account in it. */
export function PhoneHeader() {
  const { workspace } = useAdmitted()

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur-sm md:hidden">
      <SidebarTrigger className="-ms-2 size-9" />
      <WorkspaceAvatar workspace={workspace} />
      <span className="min-w-0 truncate text-sm font-semibold">{workspaceName(workspace)}</span>
    </header>
  )
}

/** The bar at the bottom on phones, one tap from each part of the app. */
export function PhoneNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm md:hidden"
    >
      <div className="grid grid-cols-4">
        {[BLOG, TESTIMONIALS, LEADS, SETTINGS].map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            aria-label={label}
            activeOptions={{ includeSearch: false }}
            className="group/tab flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=page]:font-medium aria-[current=page]:text-foreground"
          >
            <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]/tab:bg-muted">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
