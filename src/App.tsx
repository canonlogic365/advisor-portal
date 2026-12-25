import { useEffect, useState } from 'react'
import { Layout } from './components/Layout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { PortalProvider, usePortal } from './context/PortalContext'
import { ThemeProvider } from './context/ThemeContext'
import type { ViewId } from './lib/types'
import { readViewFromHash, writeViewHash } from './lib/views'
import { AccessPending } from './pages/AccessPending'
import { Accounts } from './pages/Accounts'
import { BudgetGoals } from './pages/BudgetGoals'
import { Dashboard } from './pages/Dashboard'
import { Debts } from './pages/Debts'
import { Intake } from './pages/Intake'
import { Review } from './pages/Review'
import { Settings } from './pages/Settings'
import { SignIn } from './pages/SignIn'
import { Transactions } from './pages/Transactions'

function CurrentView({ view }: { view: ViewId }) {
  switch (view) {
    case 'intake':
      return <Intake />
    case 'accounts':
      return <Accounts />
    case 'transactions':
      return <Transactions />
    case 'debts':
      return <Debts />
    case 'budget':
      return <BudgetGoals />
    case 'review':
      return <Review />
    case 'settings':
      return <Settings />
    default:
      return <Dashboard />
  }
}

function PortalApp() {
  const { loading, session, accessPending, member } = useAuth()
  const { loading: dataLoading } = usePortal()
  const [view, setView] = useState<ViewId>(() => readViewFromHash())

  useEffect(() => {
    const onHash = () => setView(readViewFromHash())
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) writeViewHash('dashboard')
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center">Checking your session…</div>
  }
  if (!session) return <SignIn />
  if (accessPending) return <AccessPending />
  if (!member) return <AccessPending />

  return (
    <Layout
      view={view}
      onNavigate={(next) => {
        writeViewHash(next)
        setView(next)
      }}
    >
      {dataLoading ? <p className="muted mb-4">Refreshing the latest numbers…</p> : null}
      <CurrentView view={view} />
    </Layout>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <PortalProvider>
          <PortalApp />
        </PortalProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
