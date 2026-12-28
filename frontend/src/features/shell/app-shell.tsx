import { Outlet } from '@tanstack/react-router'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { AppSidebar } from './app-sidebar'
import { PhoneHeader, PhoneNav } from './phone-nav'

export function AppShell() {
  return (
    <SidebarProvider className="max-md:flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <PhoneHeader />
      <PhoneNav />
      <AppSidebar />

      <SidebarInset id="main-content" tabIndex={-1} className="min-w-0 outline-none">
        {/* The extra room at the foot on phones keeps the page clear of the bottom bar. */}
        <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6 md:py-8 xl:px-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
