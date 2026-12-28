import type { ReactNode } from 'react'
import { BackLink, Page, PageHeader } from '@/components/page'

interface SettingsPageProps {
  title: ReactNode
  description?: ReactNode
  /** The page's main button, at the end of the title's row. */
  action?: ReactNode
  /** Caps a page of forms and text at a readable width. */
  narrow?: boolean
  children: ReactNode
}

/** The frame every screen under Settings shares. */
export function SettingsPage({ narrow, children, ...header }: SettingsPageProps) {
  return (
    <Page narrow={narrow}>
      <BackLink to="/settings">Back to settings</BackLink>
      <PageHeader {...header} />
      {children}
    </Page>
  )
}
