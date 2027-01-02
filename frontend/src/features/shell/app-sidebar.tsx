import { Link, type LinkProps } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAdmitted, useIsEditor, workspaceName } from '@/features/auth/admission'
import { initials } from '@/lib/initials'
import { CollectionsNav } from './collections-nav'
import { BLOG, DEVELOPERS, LEADS, SETTINGS, TESTIMONIALS } from './nav-items'
import { SignOutButton } from './sign-out-button'
import { WorkspaceAvatar } from './workspace-avatar'

/** The column beside every screen. On phones it is a sheet that the header's button opens. */
export function AppSidebar() {
  const { workspace } = useAdmitted()
  const editor = useIsEditor()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar variant="inset">
      <SidebarHeader role="banner">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg">
              <Link to="/leads" onClick={() => setOpenMobile(false)}>
                <WorkspaceAvatar workspace={workspace} />
                <span className="truncate font-semibold">{workspaceName(workspace)}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="Main" className="flex flex-1 flex-col">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <NavItem {...BLOG} />
                <NavItem {...TESTIMONIALS} />
                <CollectionsNav />
                <NavItem {...LEADS} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {/* Set up once and rarely opened, so these sit at the foot. */}
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu>
                {editor && <NavItem {...DEVELOPERS} />}
                <NavItem {...SETTINGS} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter
        role="region"
        aria-label="Account"
        className="border-t max-md:pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <Account />
      </SidebarFooter>
    </Sidebar>
  )
}

interface NavItemProps {
  to: LinkProps['to']
  label: string
  icon: LucideIcon
}

function NavItem({ to, label, icon: Icon }: NavItemProps) {
  const { setOpenMobile } = useSidebar()

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        className="text-muted-foreground data-active:bg-background data-active:text-foreground data-active:shadow-sm max-md:h-10"
      >
        <Link
          to={to}
          activeOptions={{ includeSearch: false }}
          activeProps={{ 'data-active': true }}
          onClick={() => setOpenMobile(false)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

/** Who is signed in, and the way out. */
function Account() {
  const { user } = useAdmitted()

  return (
    <div className="flex items-center gap-2 p-2">
      <Avatar aria-hidden="true">
        <AvatarFallback className="bg-background text-xs font-medium text-foreground">
          {initials(user.name || user.email)}
        </AvatarFallback>
      </Avatar>
      <div className="grid min-w-0 flex-1 text-sm leading-tight">
        {user.name && <span className="truncate font-medium">{user.name}</span>}
        <span className="truncate text-xs text-muted-foreground">{user.email}</span>
      </div>
      <SignOutButton />
    </div>
  )
}
