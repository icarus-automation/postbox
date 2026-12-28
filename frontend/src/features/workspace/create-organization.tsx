import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group'
import { refreshAdmission } from '@/features/auth/admission'
import { AuthShell } from '@/features/auth/auth-shell'
import { signOut } from '@/features/auth/session'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { hasStatus, shownError } from '@/lib/api'
import { LogoField } from './logo-field'
import { profileRules } from './profile-rules'
import { claimableSlug, SLUG_MAX_LENGTH } from './slug'
import { createWorkspace, slugPreviewQuery } from './workspace-api'

const PREVIEW_DELAY_MS = 200

const schema = z.object({ ...profileRules, slug: z.string() })

const route = getRouteApi('/create-organization')

export function CreateOrganization() {
  const { onboarding } = route.useRouteContext()
  const navigate = route.useNavigate()
  const queryClient = useQueryClient()
  const [slugEdited, setSlugEdited] = useState(false)
  const [logo, setLogo] = useState<File | null>(null)
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)

  const { register, handleSubmit, setValue, control, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', slug: '', website: '' },
  })
  const { errors, isSubmitting } = formState
  const [name, slug] = useWatch({ control, name: ['name', 'slug'] })

  const tooLong = slug.length > SLUG_MAX_LENGTH
  const settledSlug = useDebouncedValue(slug, PREVIEW_DELAY_MS)
  // Only an answer about the slug on screen counts. While someone types, there is none.
  const settled = settledSlug === slug
  const preview = useQuery({
    ...slugPreviewQuery(settledSlug),
    enabled: settled && slug !== '' && !tooLong,
  })
  const outcome = settled ? preview.data?.outcome : undefined
  const unchecked = settled && preview.isError
  const available = preview.data?.outcome === 'available' && preview.data.slug === slug && settled
  const canCreate = name.trim() !== '' && available && !isSubmitting

  const slugError = tooLong
    ? `Use ${SLUG_MAX_LENGTH} characters or fewer.`
    : outcome === 'taken'
      ? 'That workspace URL is taken.'
      : outcome === 'invalid'
        ? 'Use letters, numbers, and hyphens.'
        : unchecked
          ? 'Could not check this workspace URL.'
          : null

  const submit = handleSubmit(async (details) => {
    if (!canCreate) return
    setFailure(null)

    try {
      await createWorkspace({ ...details, logo })
    } catch (error) {
      setFailure({
        title: 'Workspace not created',
        message: shownError(error, 'Could not create the workspace.'),
      })
      // Someone took the URL since it was checked, so check again and mark the field.
      if (hasStatus(error, 409)) void preview.refetch()
      return
    }

    const admission = await refreshAdmission(queryClient).catch(() => null)
    if (admission?.phase === 'admitted') {
      await navigate({ to: '/leads' })
    } else {
      setFailure({
        title: 'Could not continue',
        message: 'Your workspace is ready, but the next page did not load. Reload and try again.',
      })
    }
  })

  async function switchAccount() {
    setFailure(null)
    try {
      await signOut(queryClient)
      await navigate({ to: '/login' })
    } catch (error) {
      setFailure({
        title: 'Could not sign out',
        message: shownError(error, 'You are still signed in. Try again.'),
      })
    }
  }

  return (
    <AuthShell
      wide
      heading="Let's create your organization."
      description={
        <>
          Welcome, {onboarding.user.name}. One last step: set up your workspace before heading to
          the dashboard.
        </>
      }
      footer={
        <>
          Already have a workspace?{' '}
          <button
            type="button"
            className="font-medium text-foreground underline underline-offset-4"
            onClick={() => void switchAccount()}
          >
            Sign in
          </button>
        </>
      }
    >
      <form className="grid grid-cols-1 gap-5" noValidate onSubmit={(event) => void submit(event)}>
        {failure && <ErrorAlert title={failure.title} message={failure.message} />}

        <FormField id="organization-name" label="Organization name" error={errors.name?.message}>
          {(field) => (
            <Input
              type="text"
              autoComplete="organization"
              {...field}
              {...register('name', {
                onChange: (event: { target: { value: string } }) => {
                  if (!slugEdited) setValue('slug', claimableSlug(event.target.value))
                },
              })}
            />
          )}
        </FormField>

        <FormField
          id="workspace-slug"
          label="Workspace URL"
          hint="Auto-generated from your organization name. You can edit it."
          error={slugError}
        >
          {(field) => (
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>{onboarding.workspaceUrlPrefix}</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="pl-0.5!"
                {...field}
                {...register('slug', {
                  setValueAs: (value: string) => value.trim().toLowerCase(),
                  onChange: (event: { target: { value: string } }) => {
                    setSlugEdited(true)
                    setValue('slug', event.target.value.trim().toLowerCase())
                  },
                })}
              />
            </InputGroup>
          )}
        </FormField>
        {unchecked && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="-mt-3 w-fit"
            onClick={() => void preview.refetch()}
          >
            Check again
          </Button>
        )}

        <FormField
          id="company-website"
          label="Company website"
          aside="Optional"
          error={errors.website?.message}
        >
          {(field) => (
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              {...field}
              {...register('website')}
            />
          )}
        </FormField>

        <LogoField file={logo} onChoose={setLogo} onRemove={() => setLogo(null)} />

        <PendingButton
          type="submit"
          className="w-full"
          disabled={!canCreate}
          pending={isSubmitting}
          pendingLabel="Creating workspace"
        >
          Create workspace
          {!isSubmitting && <ArrowRight aria-hidden="true" />}
        </PendingButton>
      </form>
    </AuthShell>
  )
}
