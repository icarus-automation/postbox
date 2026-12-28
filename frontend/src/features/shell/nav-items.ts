import { Code, Inbox, Newspaper, Settings } from 'lucide-react'

export const BLOG = { to: '/blog', label: 'Blog', icon: Newspaper } as const
export const LEADS = { to: '/leads', label: 'Leads', icon: Inbox } as const
export const DEVELOPERS = { to: '/developers', label: 'Developers', icon: Code } as const
export const SETTINGS = { to: '/settings', label: 'Settings', icon: Settings } as const
