import { useMemo, useState, type FormEvent } from 'react'
import { Button, Field, Modal, PageHeader, SelectInput, StatCard, TextArea, TextInput } from '../components/ui'
import { usePortal } from '../context/PortalContext'
import { simulatePayoff } from '../lib/finance'
import { labelize, money, moneyExact, nowIso } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Debt, DebtType, Scope } from '../lib/types'

const TYPES: DebtType[] = ['credit_card', 'auto', 'student', 'personal_loan', 'business_loan', 'mortgage', 'other']

const emptyForm = {
  name: '',
  lender: '',
  scope: 'personal' as Scope,
  debt_type: 'credit_card' as DebtType,
  balance: '0',
  apr: '0',
  min_payment: '0',
  target_payment: '0',
  credit_limit: '',
  due_day: '',
  notes: '',
}

export function Debts() {
  const { data, refresh } = usePortal()
  const [editing, setEditing] = useState<Debt | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [extra, setExtra] = useState(100)
  const [error, setError] = useState<string | null>(null)

  const avalanche = useMemo(() => simulatePayoff(data.debts, extra, 'avalanche'), [data.debts, extra])
  const snowball = useMemo(() => simulatePayoff(data.debts, extra, 'snowball'), [data.debts, extra])
  const baseline = useMemo(() => simulatePayoff(data.debts, 0, 'avalanche'), [data.debts])

  function openCreate() {
    setForm(emptyForm)
    setCreating(true)
    setEditing(null)
  }

  function openEdit(debt: Debt) {
    setEditing(debt)
    setCreating(false)
    setForm({
      name: debt.name,
      lender: debt.lender ?? '',
      scope: debt.scope,
      debt_type: debt.debt_type,
      balance: String(debt.balance),
      apr: String(debt.apr),
      min_payment: String(debt.min_payment),
      target_payment: String(debt.target_payment),
      credit_limit: debt.credit_limit == null ? '' : String(debt.credit_limit),
      due_day: debt.due_day == null ? '' : String(debt.due_day),
      notes: debt.notes ?? '',
    })
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    const payload = {
      name: form.name.trim(),
      lender: form.lender.trim() || null,
      scope: form.scope,
      debt_type: form.debt_type,
      balance: Number(form.balance || 0),
      apr: Number(form.apr || 0),
      min_payment: Number(form.min_payment || 0),
      target_payment: Number(form.target_payment || 0),
      credit_limit: form.credit_limit === '' ? null : Number(form.credit_limit),
      due_day: form.due_day === '' ? null : Number(form.due_day),
      notes: form.notes.trim() || null,
      updated_at: nowIso(),
    }
    const query = editing
      ? supabase.from('ap_debts').update(payload).eq('id', editing.id)
      : supabase.from('ap_debts').insert(payload)
    const { error: saveError } = await query
    if (saveError) {
      setError(saveError.message)
      return
    }
    setCreating(false)
    setEditing(null)
    await refresh()
  }

  async function onDelete(debt: Debt) {
    if (!confirm(`Delete ${debt.name}?`)) return
    await supabase.from('ap_debts').delete().eq('id', debt.id)
    await refresh()
  }

  return (
    <div>
      <PageHeader
        title="Debts & Paydown"
        subtitle="Track cards and loans, then compare avalanche and snowball payoff with extra monthly cash."
        actions={<Button type="button" onClick={openCreate}>Add debt</Button>}
      />

      <div className="card mb-6 p-5">
        <h2 className="text-xl">Avalanche vs snowball</h2>
        <p className="muted mt-1">Avalanche pays highest APR first. Snowball pays smallest balance first.</p>
        <label className="mt-4 block">
          <span className="text-sm font-semibold">Extra monthly payment: {money(extra)}</span>
          <input
            className="mt-2 w-full"
            type="range"
            min={0}
            max={2000}
            step={25}
            value={extra}
            onChange={(e) => setExtra(Number(e.target.value))}
          />
        </label>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <StatCard
            label="Avalanche"
            value={`${avalanche.months} months`}
            hint={`Interest ${moneyExact(avalanche.totalInterest)} · saved vs mins ${moneyExact(Math.max(baseline.totalInterest - avalanche.totalInterest, 0))}`}
          />
          <StatCard
            label="Snowball"
            value={`${snowball.months} months`}
            hint={`Interest ${moneyExact(snowball.totalInterest)} · saved vs mins ${moneyExact(Math.max(baseline.totalInterest - snowball.totalInterest, 0))}`}
          />
        </div>
        <p className="muted mt-3 text-sm">Avalanche order: {avalanche.order.join(' → ') || 'Add debts to model payoff.'}</p>
        <p className="muted text-sm">Snowball order: {snowball.order.join(' → ') || 'Add debts to model payoff.'}</p>
      </div>

      <div className="card table-wrap p-2">
        <table className="data">
          <thead>
            <tr>
              <th>Debt</th>
              <th>Balance</th>
              <th>APR</th>
              <th>Payments</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.debts.map((debt) => (
              <tr key={debt.id}>
                <td>
                  <div className="font-semibold">{debt.name}</div>
                  <div className="muted text-sm">{debt.lender || 'No lender'} · {labelize(debt.debt_type)} · {debt.scope}</div>
                </td>
                <td>{moneyExact(debt.balance)}</td>
                <td>{debt.apr}%</td>
                <td>
                  Min {moneyExact(debt.min_payment)}
                  <div className="muted text-sm">Target {moneyExact(debt.target_payment)}</div>
                </td>
                <td>
                  <div className="flex gap-2">
                    <Button variant="secondary" type="button" onClick={() => openEdit(debt)}>Edit</Button>
                    <Button variant="danger" type="button" onClick={() => void onDelete(debt)}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {creating || editing ? (
        <Modal title={editing ? 'Edit debt' : 'Add debt'} onClose={() => { setCreating(false); setEditing(null) }}>
          <form className="grid gap-3" onSubmit={(event) => void onSave(event)}>
            <Field label="Name"><TextInput required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Lender"><TextInput value={form.lender} onChange={(e) => setForm({ ...form, lender: e.target.value })} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Scope">
                <SelectInput value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value as Scope })}>
                  <option value="personal">Personal</option>
                  <option value="business">Business</option>
                </SelectInput>
              </Field>
              <Field label="Type">
                <SelectInput value={form.debt_type} onChange={(e) => setForm({ ...form, debt_type: e.target.value as DebtType })}>
                  {TYPES.map((type) => <option key={type} value={type}>{labelize(type)}</option>)}
                </SelectInput>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Balance"><TextInput type="number" step="0.01" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} /></Field>
              <Field label="APR %"><TextInput type="number" step="0.01" value={form.apr} onChange={(e) => setForm({ ...form, apr: e.target.value })} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Minimum payment"><TextInput type="number" step="0.01" value={form.min_payment} onChange={(e) => setForm({ ...form, min_payment: e.target.value })} /></Field>
              <Field label="Target payment"><TextInput type="number" step="0.01" value={form.target_payment} onChange={(e) => setForm({ ...form, target_payment: e.target.value })} /></Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Credit limit"><TextInput type="number" step="0.01" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: e.target.value })} /></Field>
              <Field label="Due day"><TextInput type="number" min={1} max={31} value={form.due_day} onChange={(e) => setForm({ ...form, due_day: e.target.value })} /></Field>
            </div>
            <Field label="Notes"><TextArea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : null}
            <Button type="submit">Save debt</Button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
