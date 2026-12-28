import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ApiError, shownError } from '@/lib/api'
import { AuthShell } from './auth-shell'
import { GoogleButton } from './google-button'
import { newPasswordSchema, PASSWORD_HINT, PASSWORD_TOO_LONG, PASSWORD_TOO_SHORT } from './password'
import { SessionError, signUp } from './session'

const EMAIL_INVALID = 'Enter a valid email address.'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name.'),
  email: z.string().min(1, 'Enter your email.').pipe(z.email(EMAIL_INVALID)),
  password: newPasswordSchema,
})

export function SignUp() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '' },
  })
  const { errors, isSubmitting } = formState

  const submit = handleSubmit(async (details) => {
    setFailure(null)
    try {
      const admission = await signUp(queryClient, details)
      // An invited person may already have a workspace. Everyone else makes one next.
      await navigate({ to: admission.phase === 'admitted' ? '/leads' : '/create-organization' })
    } catch (error) {
      const refusal = fieldRefusal(error)
      if (refusal) {
        setError(refusal.field, { message: refusal.message }, { shouldFocus: true })
        return
      }
      setFailure({
        title: error instanceof SessionError ? 'Could not continue' : 'Sign up failed',
        message: shownError(error, 'Could not create your account. Try again.'),
      })
    }
  })

  return (
    <AuthShell
      heading="Create account"
      description="Continue with Google or use your email, then name your workspace."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton />
      <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">or</FieldSeparator>

      <form className="grid gap-4" noValidate onSubmit={(event) => void submit(event)}>
        {failure && <ErrorAlert title={failure.title} message={failure.message} />}

        <FormField id="name" label="Name" error={errors.name?.message}>
          {(control) => (
            <Input type="text" autoComplete="name" {...control} {...register('name')} />
          )}
        </FormField>

        <FormField id="email" label="Email" error={errors.email?.message}>
          {(control) => (
            <Input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </FormField>

        <FormField
          id="password"
          label="Password"
          // The rule steps aside once the error says the same thing in red.
          hint={errors.password ? undefined : PASSWORD_HINT}
          error={errors.password?.message}
        >
          {(control) => (
            <Input
              type="password"
              autoComplete="new-password"
              {...control}
              {...register('password')}
            />
          )}
        </FormField>

        <PendingButton
          type="submit"
          className="w-full"
          pending={isSubmitting}
          pendingLabel="Creating account"
        >
          {isSubmitting ? 'Creating account' : 'Create account'}
        </PendingButton>
      </form>
    </AuthShell>
  )
}

/**
 * Better Auth's refusals that belong to one field. Its own wording, such as "User already
 * exists. Use another email.", does not say what to do next.
 */
function fieldRefusal(error: unknown): { field: 'email' | 'password'; message: string } | null {
  if (!(error instanceof ApiError)) return null

  switch (error.code) {
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return { field: 'email', message: 'This email already has an account. Sign in instead.' }
    case 'INVALID_EMAIL':
      return { field: 'email', message: EMAIL_INVALID }
    case 'PASSWORD_TOO_SHORT':
      return { field: 'password', message: PASSWORD_TOO_SHORT }
    case 'PASSWORD_TOO_LONG':
      return { field: 'password', message: PASSWORD_TOO_LONG }
    case 'VALIDATION_ERROR':
      return error.messages.some((line) => line.includes('[body.email]'))
        ? { field: 'email', message: EMAIL_INVALID }
        : null
    default:
      return null
  }
}
