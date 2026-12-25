import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge, Button, ErrorBanner, PageHeader, ProgressBar, StatCard } from '../components/ui'
import { usePortal } from '../context/PortalContext'
import { computeTotals, countedAccounts, goalProgress } from '../lib/finance'
import { formatDate, labelize, money, moneyExact, nowIso, todayIso } from '../lib/format'
import { supabase } from '../lib/supabase'

const PIE_COLORS = ['#2f5d50', '#8a6a3b', '#4d6d8a', '#9b3d3d', '#6b7c59', '#7a5c8a', '#3d6b7a', '#b08968']

export function Dashboard() {
  const { data, refresh, error } = usePortal()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const totals = useMemo(() => computeTotals(data), [data])

  const categoryData = useMemo(() => {
    const map = new Map<string, number>()
    for (const account of countedAccounts(data.accounts)) {
      map.set(account.category, (map.get(account.category) ?? 0) + account.balance)
    }
    return [...map.entries()].map(([name, value]) => ({ name: labelize(name), value }))
  }, [data.accounts])

  const scopeData = [
    { name: 'Personal', value: totals.personalAssets },
    { name: 'Business', value: totals.businessAssets },
  ]

  const planned = data.accounts.filter((account) => account.status === 'planned')

  async function saveSnapshot() {
    setSaving(true)
    setSaveError(null)
    const { error: insertError } = await supabase.from('ap_balance_snapshots').insert({
      snapshot_date: todayIso(),
      total_assets: totals.totalAssets,
      total_debts: totals.totalDebts,
      net_worth: totals.netWorth,
      personal_assets: totals.personalAssets,
      business_assets: totals.businessAssets,
      notes: `Snapshot saved ${nowIso()}`,
    })
    if (insertError) setSaveError(insertError.message)
    else await refresh()
    setSaving(false)
  }

  return (
    <div>
      <PageHeader
        title="Big Look"
        subtitle="A calm overview of net worth, cash flow, and the accounts still waiting to be opened."
        actions={
          <Button type="button" onClick={() => void saveSnapshot()} disabled={saving}>
            {saving ? 'Saving…' : 'Save Monthly/Quarterly Snapshot'}
          </Button>
        }
      />
      <ErrorBanner message={error || saveError} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net worth" value={money(totals.netWorth)} hint="Active assets minus debts" />
        <StatCard
          label="Total assets"
          value={money(totals.totalAssets)}
          hint={`Personal ${money(totals.personalAssets)} · Business ${money(totals.businessAssets)}`}
        />
        <StatCard label="Total debts" value={money(totals.totalDebts)} />
        <StatCard
          label="Monthly net cash flow"
          value={money(totals.monthlyNetCashFlow)}
          hint={`Income ${money(totals.monthlyIncome)}`}
        />
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 text-xl">Assets by category</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={categoryData} dataKey="value" nameKey="name" outerRadius={90} label>
                  {categoryData.map((entry, index) => (
                    <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => moneyExact(Number(value ?? 0))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-xl">Personal vs business</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={scopeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(value) => moneyExact(Number(value ?? 0))} />
                <Bar dataKey="value" fill="#2f5d50" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <div className="card p-4">
          <h2 className="mb-3 text-xl">Net worth trend</h2>
          {data.snapshots.length === 0 ? (
            <p className="muted">Save a snapshot to start the trend line.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer>
                <LineChart data={data.snapshots}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="snapshot_date" />
                  <YAxis />
                  <Tooltip formatter={(value) => moneyExact(Number(value ?? 0))} />
                  <Line type="monotone" dataKey="net_worth" stroke="#2f5d50" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="card p-4">
          <h2 className="mb-3 text-xl">Planned accounts</h2>
          {planned.length === 0 ? (
            <p className="muted">No planned accounts right now.</p>
          ) : (
            <ul className="space-y-3">
              {planned.map((account) => (
                <li key={account.id} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{account.name}</div>
                    <div className="muted text-sm">
                      {labelize(account.category)} · {account.scope}
                    </div>
                  </div>
                  <Badge tone="planned">Planned</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card mt-6 p-4">
        <h2 className="mb-4 text-xl">Goal progress</h2>
        <div className="space-y-4">
          {data.goals.length === 0 ? <p className="muted">No goals yet.</p> : null}
          {data.goals.map((goal) => (
            <div key={goal.id}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="font-semibold">{goal.title}</span>
                <span className="muted">
                  {money(goal.current_amount)} / {money(goal.target_amount)} · {formatDate(goal.target_date)}
                </span>
              </div>
              <ProgressBar value={goalProgress(goal)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
