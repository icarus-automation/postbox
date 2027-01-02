import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import { ExternalLink } from 'lucide-react'
import type { ReactNode } from 'react'
import { CopyButton } from '@/components/copy-button'
import { ErrorAlert } from '@/components/error-alert'
import { Page, PageHeader } from '@/components/page'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdmitted } from '@/features/auth/admission'
import { integrationKeyQuery } from '@/features/integration-key/integration-key'
import { errorMessage } from '@/lib/api'
import { API_BASE_URL } from '@/lib/env'
import { agentPrompt, guideUrl, KEY_ENV_VAR, quickReference } from './developer-snippets'

/** What a developer or an AI coding agent needs to connect a website to this organization. */
export function Developers() {
  const { workspace } = useAdmitted()
  const connection = { apiBaseUrl: API_BASE_URL, slug: workspace.slug }
  const prompt = agentPrompt(connection)

  return (
    <Page narrow>
      <PageHeader
        title="Developers"
        description="Connect your website to Postbox. Give the prompt below to an AI coding agent, or use the reference to wire it up yourself."
      />

      <Connection slug={workspace.slug} />

      <section aria-labelledby="developers-prompt" className="min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="developers-prompt">Paste this to your AI agent</h2>
            </CardTitle>
            <CardDescription>
              It points the agent at the full guide. Add the integration key to the site's
              environment as{' '}
              <code className="font-mono text-xs text-foreground">{KEY_ENV_VAR}</code>.
            </CardDescription>
            <CardAction>
              <CopyButton
                value={prompt}
                label="Copy agent prompt"
                confirmation="Agent prompt copied"
              />
            </CardAction>
          </CardHeader>
          <CardContent>
            {/* A group and not a region, because the section around it already has this name. */}
            <CodeBlock label="Agent prompt" className="whitespace-pre-wrap">
              {prompt}
            </CodeBlock>
          </CardContent>
        </Card>
      </section>

      <section
        aria-labelledby="developers-reference"
        className="mt-2 grid min-w-0 grid-cols-1 gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="developers-reference" className="font-medium">
            Quick reference
          </h2>
          <Button asChild variant="outline" size="sm">
            <a href={guideUrl(API_BASE_URL)} target="_blank" rel="noopener">
              Read the full guide <ExternalLink aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </Button>
        </div>
        <ul className="grid grid-cols-1 gap-4">
          {quickReference(connection).map((item) => (
            <li key={item.id} className="min-w-0">
              <Card size="sm">
                <CardHeader>
                  <CardTitle>
                    <h3>{item.title}</h3>
                  </CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                  <CardAction>
                    <CopyButton
                      value={item.example}
                      label={`Copy example: ${item.title}`}
                      confirmation={`${item.title} example copied`}
                    />
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <CodeBlock label={`Example: ${item.title}`}>{item.example}</CodeBlock>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  )
}

interface CodeBlockProps {
  label: string
  className?: string
  children: string
}

/** Code to read and copy. It takes focus, so the keyboard can scroll it. */
function CodeBlock({ label, className, children }: CodeBlockProps) {
  return (
    <pre
      tabIndex={0}
      role="group"
      aria-label={label}
      className={cn(
        'overflow-x-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs leading-5 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <code>{children}</code>
    </pre>
  )
}

function Connection({ slug }: { slug: string }) {
  const { data, error, refetch } = useQuery(integrationKeyQuery)

  return (
    <section aria-labelledby="developers-connection" className="grid grid-cols-1 gap-4">
      {!data && error && (
        <ErrorAlert
          title="Could not load the integration key"
          message={errorMessage(error, 'Could not load the integration key.')}
          onRetry={() => void refetch()}
        >
          <Button asChild variant="outline" size="sm">
            <Link to="/settings/integration-key">Open integration key settings</Link>
          </Button>
        </ErrorAlert>
      )}

      <Card className="gap-4 pb-0">
        <CardHeader>
          <CardTitle>
            <h2 id="developers-connection">Connection</h2>
          </CardTitle>
          <CardDescription>
            The integration key reads published posts, testimonials and entries, sends leads, and nothing
            else, so it is safe in website code. To replace it,{' '}
            <Link
              to="/settings/integration-key"
              className="text-foreground underline underline-offset-4"
            >
              rotate it in Settings
            </Link>
            .
          </CardDescription>
        </CardHeader>
        <dl className="divide-y border-t">
          {/* The address and slug come from here, so they stay when only the key fails. */}
          {(data || !error) && (
            <ConnectionRow
              label="Integration key"
              action={
                data && (
                  <CopyButton
                    value={data.key}
                    label="Copy integration key"
                    confirmation="Integration key copied"
                  />
                )
              }
            >
              {data ? (
                data.key
              ) : (
                <span role="status">
                  <span className="sr-only">Loading the integration key</span>
                  <Skeleton className="h-4 w-64 max-w-full" />
                </span>
              )}
            </ConnectionRow>
          )}
          <ConnectionRow
            label="API base URL"
            action={
              <CopyButton
                value={API_BASE_URL}
                label="Copy API base URL"
                confirmation="API base URL copied"
              />
            }
          >
            {API_BASE_URL}
          </ConnectionRow>
          <ConnectionRow
            label="Organization slug"
            action={
              <CopyButton
                value={slug}
                label="Copy organization slug"
                confirmation="Organization slug copied"
              />
            }
          >
            {slug}
          </ConnectionRow>
        </dl>
      </Card>
    </section>
  )
}

interface ConnectionRowProps {
  label: string
  action: ReactNode
  children: ReactNode
}

function ConnectionRow({ label, action, children }: ConnectionRowProps) {
  return (
    <div className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 px-6 py-2.5 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
      <dt className="text-muted-foreground max-sm:col-start-1">{label}</dt>
      <dd className="min-w-0 font-mono text-xs leading-5 break-all max-sm:col-start-1">
        {children}
      </dd>
      {action && (
        <dd className="max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1">{action}</dd>
      )}
    </div>
  )
}
