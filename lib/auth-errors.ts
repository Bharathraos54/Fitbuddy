type AuthProblem = { code?: string; status?: number; name?: string }

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check them, or reset your password.',
  email_not_confirmed: 'Confirm your email first. Open the link we sent when you signed up.',
  email_address_invalid: 'That email address doesn’t look right. Please check it.',
  user_already_exists: 'You already have an account with this email. Sign in instead.',
  email_exists: 'You already have an account with this email. Sign in instead.',
  signup_disabled: 'New accounts are closed for now.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
  same_password: 'That’s your current password. Choose a new one.',
  over_email_send_rate_limit: 'We’ve sent too many emails just now. Please try again in an hour.',
  over_request_rate_limit: 'Too many tries. Please wait a few minutes.',
  session_not_found: 'This link has expired. Please ask for a new one.',
  reauthentication_needed: 'For your safety, ask for a new reset link first.',
}

/** Plain words for a sign-in problem. Never shows the service's own message. */
export function authMessage(error: AuthProblem): string {
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]
  // No status means the request never got an answer.
  if (!error.status || error.name === 'AuthRetryableFetchError') {
    return 'We couldn’t reach FitBuddy. Check your connection and try again.'
  }
  return 'Something went wrong. Please try again.'
}
