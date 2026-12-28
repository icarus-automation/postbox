import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { refreshAdmission } from '@/features/auth/admission'
import { newPasswordSchema, PASSWORD_HINT } from '@/features/auth/password'
import { api, errorMessage, hasStatus } from '@/lib/api'

const schema = z.object({ password: newPasswordSchema })

/** For an account made through Google, which has no password yet. */
export function SetPasswordForm() {
  const queryClient = useQueryClient()
  const { register, handleSubmit, setError, reset, formState } = useForm({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { password: '' },
  })
  const { errors, isSubmitting } = formState

  const submit = handleSubmit(async ({ password }) => {
    try {
      await api('/account/password', { method: 'POST', body: { newPassword: password } })
      toast.success('Password set')
    } catch (error) {
      if (!hasStatus(error, 409)) {
        setError('password', { message: errorMessage(error, 'Could not set the password.') })
        return
      }
      // Another tab set one first. The form is about to go, so the toast says why.
      toast.error('Your account already has a password.')
    }
    reset()
    // Reading admission again takes this form off the page.
    await refreshAdmission(queryClient).catch(() => undefined)
  })

  return (
    <Card>
      <form
        className="contents"
        noValidate
        aria-labelledby="set-password-heading"
        onSubmit={(event) => void submit(event)}
      >
        <CardHeader>
          <CardTitle>
            <h2 id="set-password-heading">Set a password</h2>
          </CardTitle>
          <CardDescription>You can then sign in with your email and this password.</CardDescription>
        </CardHeader>
        <CardContent>
          <FormField
            id="new-password"
            label="Password"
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
        </CardContent>
        <CardFooter className="border-t">
          <PendingButton type="submit" pending={isSubmitting} pendingLabel="Setting the password">
            Set password
          </PendingButton>
        </CardFooter>
      </form>
    </Card>
  )
}
