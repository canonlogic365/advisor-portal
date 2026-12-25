import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui'

export function AccessPending() {
  const { user, signOut, refreshMember } = useAuth()

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="card w-full max-w-lg p-7">
        <h1 className="text-3xl">Access Pending</h1>
        <p className="muted mt-3">
          You are signed in as <strong>{user?.email}</strong>, but this email is not on the portal
          access list yet. Ask the advisor to add it in Access & Settings during your sit-down, then
          check again.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button type="button" onClick={() => void refreshMember()}>
            Check access again
          </Button>
          <Button variant="secondary" type="button" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
