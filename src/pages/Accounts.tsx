import { useMemo, useState, type FormEvent } from 'react'
import { Badge, Button, Field, Modal, PageHeader, SelectInput, TextArea, TextInput } from '../components/ui'
import { usePortal } from '../context/PortalContext'
import { formatDateTime, labelize, moneyExact, nowIso, pct } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Account, AccountCategory, AccountStatus, Scope } from '../lib/types'

const CATEGORIES: AccountCategory[] = [
  'checking',
  'savings',
  'hysa',
  '401k',
  'hsa',
  'roth_ira',
  'traditional_ira',
  'brokerage',
  'other',
]

const emptyForm = {
  name: '',
  institution: '',
  scope: 'personal' as Scope,
  category: 'checking' as AccountCategory,
  balance: '0',
  apy_or_return: '',
  employer_annual_contrib: '0',
  monthly_contrib: '0',
  status: 'active' as AccountStatus,
  notes: '',
}

export function Accounts() {
  const { data, refresh } = usePortal()
  const [filter, setFilter] = useState<'all' | Scope>('all')
  const [editing, setEditing] = useState<Account | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  const rows = useMemo(
    () => data.accounts.filter((account) => filter === 'all' || account.scope === filter),
    [data.accounts, filter],
  )

  function openCreate() {
    setForm(emptyForm)
    setCreating(true)
    setEditing(null)
    setError(null)
  }

  function openEdit(account: Account) {
    setEditing(account)
    setCreating(false)
    setForm({
      name: account.name,
      institution: account.institution ?? '',
      scope: account.scope,
      category: account.category,
      balance: String(account.balance),
      apy_or_return: account.apy_or_return == null ? '' : String(account.apy_or_return),
      employer_annual_contrib: String(account.employer_annual_contrib),
      monthly_contrib: String(account.monthly_contrib),
      status: account.status,
      notes: account.notes ?? '',
    })
    setError(null)
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    const payload = {
      name: form.name.trim(),
      institution: form.institution.trim() || null,
      scope: form.scope,
      category: form.category,
      balance: Number(form.balance || 0),
      apy_or_return: form.apy_or_return === '' ? null : Number(form.apy_or_return),
      employer_annual_contrib: Number(form.employer_annual_contrib || 0),
      monthly_contrib: Number(form.monthly_contrib || 0),
      status: form.status,
      notes: form.notes.trim() || null,
      last_updated_at: nowIso(),
    }
    const query = editing
      ? supabase.from('ap_accounts').update(payload).eq('id', editing.id)
      : supabase.from('ap_accounts').insert(payload)
    const { error: saveError } = await query
    if (saveError) {
      setError(saveError.message)
      return
    }
    setCreating(false)
    setEditing(null)
    await refresh()
  }

  async function onDelete(account: Account) {
    if (!confirm(`Delete ${account.name}?`)) return
    const { error: deleteError } = await supabase.from('ap_accounts').delete().eq('id', account.id)
    if (deleteError) setError(deleteError.message)
    else await refresh()
  }

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Personal and business balances, planned accounts, and contribution details."
        actions={
          <Button type="button" onClick={openCreate}>
            Add account
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(['all', 'personal', 'business'] as const).map((value) => (
          <Button
            key={value}
            type="button"
            variant={filter === value ? 'primary' : 'secondary'}
            onClick={() => setFilter(value)}
          >
            {labelize(value)}
          </Button>
        ))}
      </div>
      {error ? <p className="mb-3" style={{ color: 'var(--danger)' }}>{error}</p> : null}
      <div className="card table-wrap p-2">
        <table className="data">
          <thead>
            <tr>
              <th>Account</th>
              <th>Scope</th>
              <th>Balance</th>
              <th>APY / return</th>
              <th>Contributions</th>
              <th>Updated</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((account) => (
              <tr key={account.id}>
                <td>
                  <div className="font-semibold">{account.name}</div>
                  <div className="muted text-sm">
                    {account.institution || 'No institution'} · {labelize(account.category)}
                  </div>
                  <div className="mt-1">
                    <Badge tone={account.status === 'planned' ? 'planned' : account.status === 'active' ? 'good' : 'neutral'}>
                      {labelize(account.status)}
                    </Badge>
                  </div>
                </td>
                <td className="capitalize">{account.scope}</td>
                <td>{moneyExact(account.balance)}</td>
                <td>{pct(account.apy_or_return)}</td>
                <td>
                  <div>Monthly {moneyExact(account.monthly_contrib)}</div>
                  <div className="muted text-sm">Employer {moneyExact(account.employer_annual_contrib)}/yr</div>
                </td>
                <td>{formatDateTime(account.last_updated_at)}</td>
                <td>
                  <div className="flex gap-2">
                    <Button variant="secondary" type="button" onClick={() => openEdit(account)}>
                      Edit
                    </Button>
                    <Button variant="danger" type="button" onClick={() => void onDelete(account)}>
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating || editing ? (
        <Modal title={editing ? 'Edit account' : 'Add account'} onClose={() => { setCreating(false); setEditing(null) }}>
          <form className="grid gap-3" onSubmit={(event) => void onSave(event)}>
            <Field label="Name"><TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Institution"><TextInput value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Scope">
                <SelectInput value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope })}>
                  <option value="personal">Personal</option>
                  <option value="business">Business</option>
                </SelectInput>
              </Field>
              <Field label="Category">
                <SelectInput value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AccountCategory })}>
                  {CATEGORIES.map((category) => <option key={category} value={category}>{labelize(category)}</option>)}
                </SelectInput>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Balance"><TextInput type="number" step="0.01" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} /></Field>
              <Field label="APY or return %"><TextInput type="number" step="0.001" value={form.apy_or_return} onChange={(e) => setForm({ ...form, apy_or_return: e.target.value })} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Monthly contribution"><TextInput type="number" step="0.01" value={form.monthly_contrib} onChange={(e) => setForm({ ...form, monthly_contrib: e.target.value })} /></Field>
              <Field label="Employer annual contribution"><TextInput type="number" step="0.01" value={form.employer_annual_contrib} onChange={(e) => setForm({ ...form, employer_annual_contrib: e.target.value })} /></Field>
            </div>
            <Field label="Status">
              <SelectInput value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AccountStatus })}>
                <option value="active">Active</option>
                <option value="planned">Planned</option>
                <option value="closed">Closed</option>
              </SelectInput>
            </Field>
            <Field label="Notes"><TextArea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : null}
            <Button type="submit">Save account</Button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
