const MESSAGES = new Map([
  ['access_denied', 'Google sign-in was cancelled.'],
  ['unable_to_link_account', 'Google could not be linked to this account.'],
  [
    'account_already_linked_to_different_user',
    'That Google account is already linked to a different user.',
  ],
  ['email_does_not_match', 'The Google email does not match this account.'],
  ['email_not_found', 'Google did not return an email address.'],
])

/** Better Auth reports a failed Google sign-in as `/login?error=code`. The code is never shown. */
export function oauthErrorMessage(code: string | undefined): string | null {
  if (!code) return null
  return MESSAGES.get(code) ?? 'Google sign-in did not finish.'
}
