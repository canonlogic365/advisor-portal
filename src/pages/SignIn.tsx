import { useState, type FormEvent } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { Button, Field, TextInput } from '../components/ui'

export function SignIn() {
  const { signIn } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the sign-in link.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md p-7">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <div className="muted text-sm">Private wealth workspace</div>
            <h1 className="mt-1 text-3xl">Advisor Portal</h1>
          </div>
          <Button variant="secondary" type="button" onClick={toggleTheme} aria-label="Toggle color theme">
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </Button>
        </div>
        <p className="muted mb-6">
          Sign in with a magic link. We will email a one-time link to the address your advisor added
          for this portal.
        </p>
        {sent ? (
          <div className="rounded-xl p-4" style={{ background: 'var(--accent-soft)' }}>
            Check your inbox for the sign-in link. You can close this tab after you open it.
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
            <Field label="Email">
              <TextInput
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@email.com"
              />
            </Field>
            {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : null}
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? 'Sending link…' : 'Email me a sign-in link'}
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
