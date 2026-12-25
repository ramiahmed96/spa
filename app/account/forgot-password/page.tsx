import Link from 'next/link'
import { confirmPasswordResetAction, requestPasswordResetAction } from '../actions'

export const dynamic = 'force-dynamic'

const errors: Record<string, string> = {
  invalid_email: 'Please enter a valid email address.',
  not_found: 'No client account was found with that email. Please create an account first or check the spelling.',
  server: 'Could not reach the authentication server. Please try again.',
  smtp: 'Email delivery is not configured yet on the server. Please contact the spa.',
  invalid_code: 'Invalid or expired 6-digit verification code.',
  weak_password: 'New password must be at least 8 characters and include letters and numbers.',
  mismatch: 'Passwords do not match. Please re-enter them.',
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; email?: string; sent?: string; error?: string }>
}) {
  const sp = await searchParams
  const isVerify = sp.step === 'verify'
  const email = (sp.email || '').trim()

  return (
    <main className="admin-shell">
      <section className="login-card">
        <Link className="brand" href="/">
          <span className="brand-mark">R</span>
          <span>
            RENEENIUVELLESPA<small>SPA · PASSWORD RESET</small>
          </span>
        </Link>
        <p className="eyebrow">CLIENT ACCOUNT RECOVERY</p>
        <h1>
          {isVerify ? (
            <>
              Enter your<br />
              <em>reset code.</em>
            </>
          ) : (
            <>
              Forgot your<br />
              <em>password?</em>
            </>
          )}
        </h1>
        <p>
          {isVerify
            ? `We sent a 6-digit verification code to ${email || 'your email'}. Enter it below with your new password.`
            : 'Enter your registered email address and we will send a 6-digit verification code to reset your password.'}
        </p>

        {sp.sent === '1' && (
          <p className="price-saved-message" role="status" style={{ marginBottom: 14 }}>
            If an account exists for {email}, a 6-digit verification code has been sent to your email.
          </p>
        )}

        {sp.error && errors[sp.error] && (
          <p className="form-error" role="alert">
            {errors[sp.error]}
          </p>
        )}

        {isVerify ? (
          <form action={confirmPasswordResetAction} className="admin-form">
            <label>
              Email address
              <input name="email" type="email" required defaultValue={email} maxLength={254} />
            </label>
            <label>
              6-digit verification code
              <input
                name="code"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                placeholder="123456"
              />
            </label>
            <label>
              New password (8+ chars, letters &amp; numbers)
              <input name="newPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
            </label>
            <label>
              Confirm new password
              <input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
            </label>
            <button className="button button-dark" type="submit">
              Update password &amp; sign in <span aria-hidden="true">→</span>
            </button>
            <div style={{ marginTop: 10 }}>
              <Link href="/account/forgot-password" className="text-link" style={{ fontSize: 13 }}>
                ← Send a new code
              </Link>
            </div>
          </form>
        ) : (
          <form action={requestPasswordResetAction} className="admin-form">
            <label>
              Email address
              <input name="email" type="email" required defaultValue={email} maxLength={254} autoComplete="email" placeholder="you@example.com" />
            </label>
            <button className="button button-dark" type="submit">
              Send 6-digit code <span aria-hidden="true">→</span>
            </button>
          </form>
        )}

        <Link className="back-link" href="/account">
          ← Back to Sign in
        </Link>
      </section>
    </main>
  )
}
