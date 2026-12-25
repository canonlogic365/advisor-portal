import type { ViewId } from './types'

export const VIEWS: { id: ViewId; label: string; hint: string }[] = [
  { id: 'dashboard', label: 'Big Look', hint: 'Net worth and cash flow' },
  { id: 'intake', label: 'Sit-Down Intake', hint: 'Walk through together' },
  { id: 'accounts', label: 'Accounts', hint: 'Personal and business' },
  { id: 'transactions', label: 'CSV & Activity', hint: 'Imports and transactions' },
  { id: 'debts', label: 'Debts', hint: 'Paydown planner' },
  { id: 'budget', label: 'Budget & Goals', hint: '1–3 year plan' },
  { id: 'review', label: 'Advisor Review', hint: 'Notes and models' },
  { id: 'settings', label: 'Access & Settings', hint: 'Who can sign in' },
]

export function readViewFromHash(): ViewId {
  const raw = window.location.hash.replace(/^#\/?/, '').split('&')[0]?.split('?')[0] ?? ''
  if (!raw || raw.includes('access_token') || raw.includes('error')) return 'dashboard'
  return VIEWS.some((view) => view.id === raw) ? (raw as ViewId) : 'dashboard'
}

export function writeViewHash(view: ViewId) {
  const next = `#/${view}`
  if (window.location.hash !== next) {
    window.location.hash = next
  }
}
