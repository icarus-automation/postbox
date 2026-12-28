import { createFileRoute } from '@tanstack/react-router'
import { SignUp } from '@/features/auth/sign-up'

export const Route = createFileRoute('/_guest/sign-up')({
  staticData: { title: 'Create account' },
  component: SignUp,
})
