import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Layers } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useIsEditor } from '@/features/auth/admission'
import { collectionsQuery } from '@/features/collections/collections'

/**
 * Each collection under one heading. With none, owners and admins see where to add one, and
 * members see nothing, because they cannot.
 */
export function CollectionsNav() {
  const editor = useIsEditor()
  const { setOpenMobile } = useSidebar()
  const { data: collections } = useQuery(collectionsQuery)
  if (!collections || (collections.length === 0 && !editor)) return null

  return (
    <Collapsible defaultOpen asChild>
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton className="group/collections text-muted-foreground max-md:h-10">
            <Layers aria-hidden="true" />
            <span>Collections</span>
            <ChevronRight
              aria-hidden="true"
              className="ms-auto transition-transform group-data-[state=open]/collections:rotate-90 motion-reduce:transition-none"
            />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {collections.length === 0 ? (
            <p className="mx-3.5 border-l border-sidebar-border px-4.5 py-1 text-xs leading-5 text-muted-foreground">
              No collections yet.{' '}
              <Link
                to="/settings/collections"
                className="font-medium text-foreground underline underline-offset-4"
                onClick={() => setOpenMobile(false)}
              >
                Add one in Settings
              </Link>
            </p>
          ) : (
            <SidebarMenuSub aria-label="Collections">
              {collections.map(({ id, key, name }) => (
                <SidebarMenuSubItem key={id}>
                  <SidebarMenuSubButton
                    asChild
                    className="text-muted-foreground data-active:bg-background data-active:text-foreground data-active:shadow-sm max-md:h-10"
                  >
                    <Link
                      to="/collections/$key"
                      params={{ key }}
                      activeOptions={{ includeSearch: false }}
                      activeProps={{ 'data-active': true }}
                      onClick={() => setOpenMobile(false)}
                    >
                      <span>{name}</span>
                    </Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          )}
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}
