import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { refreshAdmission, useAdmitted, useIsEditor } from '@/features/auth/admission'
import { SettingsPage } from '@/features/settings/settings-page'
import { shownError } from '@/lib/api'
import { LogoField } from './logo-field'
import { profileRules } from './profile-rules'
import { SetPasswordForm } from './set-password-form'
import { saveWorkspace, type LogoChange } from './workspace-api'

const schema = z.object(profileRules)

const UNCHANGED: LogoChange = { kind: 'unchanged' }

export function OrganizationSettings() {
  const { password } = useAdmitted()

  return (
    <SettingsPage
      narrow
      title="Organization"
      description="How your organization appears in Postbox."
    >
      <ProfileForm />
      {password === 'open' && <SetPasswordForm />}
    </SettingsPage>
  )
}

function ProfileForm() {
  const queryClient = useQueryClient()
  const { workspace, workspaceUrlPrefix } = useAdmitted()
  const editor = useIsEditor()
  const [logo, setLogo] = useState<LogoChange>(UNCHANGED)
  const [failure, setFailure] = useState<string | null>(null)

  const { register, handleSubmit, reset, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    disabled: !editor,
    defaultValues: { name: workspace.name, website: workspace.website ?? '' },
  })
  const { errors, isSubmitting } = formState

  const submit = handleSubmit(async (profile) => {
    setFailure(null)
    try {
      await saveWorkspace({ ...profile, logo })
    } catch (error) {
      setFailure(shownError(error, 'Could not save the workspace.'))
      return
    }

    reset(profile)
    setLogo(UNCHANGED)
    toast.success('Changes saved')
    // The sidebar shows the name and logo from here. The save worked either way, so a failed
    // read is not an error to report. The next page load picks the changes up.
    await refreshAdmission(queryClient).catch(() => undefined)
  })

  return (
    <Card>
      <form
        className="contents"
        noValidate
        aria-label="Organization"
        onSubmit={(event) => void submit(event)}
      >
        <CardContent className="grid grid-cols-1 gap-5">
          {failure && <ErrorAlert title="Changes not saved" message={failure} />}

          <FormField id="organization-name" label="Organization name" error={errors.name?.message}>
            {(control) => (
              <Input type="text" autoComplete="organization" {...control} {...register('name')} />
            )}
          </FormField>

          <dl className="grid gap-1.5">
            <dt className="font-medium">Workspace URL</dt>
            <dd className="rounded-md bg-muted px-2.5 py-2 break-all text-muted-foreground">
              {workspaceUrlPrefix}
              {workspace.slug}
            </dd>
          </dl>

          <FormField
            id="company-website"
            label="Company website"
            aside="Optional"
            error={errors.website?.message}
          >
            {(control) => (
              <Input
                type="url"
                inputMode="url"
                placeholder="https://"
                {...control}
                {...register('website')}
              />
            )}
          </FormField>

          {editor ? (
            <>
              <LogoField
                file={logo.kind === 'file' ? logo.file : null}
                currentUrl={logo.kind === 'clear' ? null : workspace.logoUrl}
                onChoose={(file) => setLogo({ kind: 'file', file })}
                // The first press drops a file that was only chosen. The next drops the logo.
                onRemove={() => setLogo(logo.kind === 'file' ? UNCHANGED : { kind: 'clear' })}
              />
              {logo.kind === 'clear' && (
                <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
                  <p role="status" className="text-muted-foreground">
                    Your logo goes away when you save.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLogo(UNCHANGED)}
                  >
                    Keep logo
                  </Button>
                </div>
              )}
            </>
          ) : (
            workspace.logoUrl && (
              <div className="grid gap-1.5">
                <span className="font-medium">Organization logo</span>
                <img
                  src={workspace.logoUrl}
                  alt="Current logo"
                  className="size-12 rounded-lg border object-cover"
                />
              </div>
            )
          )}
        </CardContent>

        <CardFooter className="border-t">
          {editor ? (
            <PendingButton type="submit" pending={isSubmitting} pendingLabel="Saving">
              {isSubmitting ? 'Saving' : 'Save'}
            </PendingButton>
          ) : (
            <p className="text-muted-foreground">An owner or admin can change these.</p>
          )}
        </CardFooter>
      </form>
    </Card>
  )
}
