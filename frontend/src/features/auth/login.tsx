import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { shownError } from '@/lib/api'
import { AuthShell } from './auth-shell'
import { GoogleButton } from './google-button'
import { oauthErrorMessage } from './oauth-error'
import { safeReturnUrl } from './return-url'
import { SessionError, signIn } from './session'

const schema = z.object({
  email: z.email('Enter your email.'),
  password: z.string().min(1, 'Enter your password.'),
})

const route = getRouteApi('/_guest/login')

export function Login() {
  const { returnUrl, error: oauthError } = route.useSearch()
  const navigate = route.useNavigate()
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting, submitCount } = formState

  // Google's failure is old news once the person tries again with a password.
  const oauthMessage = submitCount === 0 ? oauthErrorMessage(oauthError) : null
  const notice = failure ?? (oauthMessage && { title: 'Sign in failed', message: oauthMessage })

  const submit = handleSubmit(async (credentials) => {
    setFailure(null)
    try {
      const admission = await signIn(queryClient, credentials)
      await navigate(
        admission.phase === 'onboarding'
          ? { to: '/create-organization' }
          : { href: safeReturnUrl(returnUrl) },
      )
    } catch (error) {
      setFailure({
        title: error instanceof SessionError ? 'Could not open leads' : 'Sign in failed',
        message: shownError(error, 'Could not sign in. Try again.'),
      })
    }
  })

  return (
    <AuthShell
      heading="Sign in to Postbox"
      description="Continue with Google or use your email."
      footer={
        <>
          No account yet?{' '}
          <Link to="/sign-up" className="font-medium text-foreground underline underline-offset-4">
            Create one
          </Link>
        </>
      }
    >
      <GoogleButton returnUrl={returnUrl && safeReturnUrl(returnUrl)} />
      <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">or</FieldSeparator>

      <form className="grid gap-4" noValidate onSubmit={(event) => void submit(event)}>
        {notice && <ErrorAlert title={notice.title} message={notice.message} />}

        <FormField id="email" label="Email" error={errors.email?.message}>
          {(control) => (
            <Input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </FormField>

        <FormField id="password" label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              type="password"
              autoComplete="current-password"
              {...control}
              {...register('password')}
            />
          )}
        </FormField>

        <PendingButton
          type="submit"
          className="w-full"
          pending={isSubmitting}
          pendingLabel="Signing in"
        >
          {isSubmitting ? 'Signing in' : 'Sign in'}
        </PendingButton>
      </form>
    </AuthShell>
  )
}
