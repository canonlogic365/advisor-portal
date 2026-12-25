import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  mapAccount,
  mapBudget,
  mapDebt,
  mapGoal,
  mapImport,
  mapIntake,
  mapMember,
  mapNote,
  mapSnapshot,
  mapTransaction,
} from '../lib/mappers'
import { supabase } from '../lib/supabase'
import type { PortalData } from '../lib/types'
import { useAuth } from './AuthContext'

interface PortalContextValue {
  data: PortalData
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

const emptyData: PortalData = {
  members: [],
  intake: null,
  accounts: [],
  debts: [],
  budgetItems: [],
  goals: [],
  imports: [],
  transactions: [],
  notes: [],
  snapshots: [],
}

const PortalContext = createContext<PortalContextValue | null>(null)

export function PortalProvider({ children }: { children: ReactNode }) {
  const { member } = useAuth()
  const [data, setData] = useState<PortalData>(emptyData)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!member) {
      setData(emptyData)
      return
    }
    setLoading(true)
    setError(null)
    const [
      members,
      intake,
      accounts,
      debts,
      budget,
      goals,
      imports,
      transactions,
      notes,
      snapshots,
    ] = await Promise.all([
      supabase.from('ap_members').select('*').order('created_at', { ascending: true }),
      supabase.from('ap_intake_profiles').select('*').order('updated_at', { ascending: false }).limit(1),
      supabase.from('ap_accounts').select('*').order('scope').order('name'),
      supabase.from('ap_debts').select('*').order('apr', { ascending: false }),
      supabase.from('ap_budget_items').select('*').order('scope').order('kind').order('name'),
      supabase.from('ap_goals').select('*').order('priority').order('title'),
      supabase.from('ap_csv_imports').select('*').order('created_at', { ascending: false }),
      supabase.from('ap_transactions').select('*').order('tx_date', { ascending: false }).limit(1000),
      supabase.from('ap_advisor_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('ap_balance_snapshots').select('*').order('snapshot_date', { ascending: true }),
    ])

    const firstError = [
      members.error,
      intake.error,
      accounts.error,
      debts.error,
      budget.error,
      goals.error,
      imports.error,
      transactions.error,
      notes.error,
      snapshots.error,
    ].find(Boolean)

    if (firstError) {
      setError(firstError.message)
      setLoading(false)
      return
    }

    setData({
      members: (members.data ?? []).map((row) => mapMember(row as Record<string, unknown>)),
      intake: intake.data?.[0] ? mapIntake(intake.data[0] as Record<string, unknown>) : null,
      accounts: (accounts.data ?? []).map((row) => mapAccount(row as Record<string, unknown>)),
      debts: (debts.data ?? []).map((row) => mapDebt(row as Record<string, unknown>)),
      budgetItems: (budget.data ?? []).map((row) => mapBudget(row as Record<string, unknown>)),
      goals: (goals.data ?? []).map((row) => mapGoal(row as Record<string, unknown>)),
      imports: (imports.data ?? []).map((row) => mapImport(row as Record<string, unknown>)),
      transactions: (transactions.data ?? []).map((row) => mapTransaction(row as Record<string, unknown>)),
      notes: (notes.data ?? []).map((row) => mapNote(row as Record<string, unknown>)),
      snapshots: (snapshots.data ?? []).map((row) => mapSnapshot(row as Record<string, unknown>)),
    })
    setLoading(false)
  }, [member])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const value = useMemo(
    () => ({ data, loading, error, refresh }),
    [data, loading, error, refresh],
  )

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
}

export function usePortal() {
  const ctx = useContext(PortalContext)
  if (!ctx) throw new Error('usePortal must be used within PortalProvider')
  return ctx
}
