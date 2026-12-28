import { z } from 'zod'

/** Better Auth's default limits. The API refuses a password outside them. */
export const PASSWORD_HINT = 'At least 8 characters.'
export const PASSWORD_TOO_SHORT = 'Use at least 8 characters.'
export const PASSWORD_TOO_LONG = 'Use 128 characters or fewer.'

export const newPasswordSchema = z.string().min(8, PASSWORD_TOO_SHORT).max(128, PASSWORD_TOO_LONG)
