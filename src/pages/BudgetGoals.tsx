import { useState, type FormEvent } from 'react'
import { Button, Field, Modal, PageHeader, ProgressBar, SelectInput, StatCard, TextArea, TextInput } from '../components/ui'
import { usePortal } from '../context/PortalContext'
import { budgetSummary, goalProgress, requiredMonthlySavings } from '../lib/finance'
import { formatDate, labelize, money, moneyExact, nowIso } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { BudgetItem, BudgetKind, Goal, GoalHorizon, Scope } from '../lib/types'

export function BudgetGoals() {
  const { data, refresh } = usePortal()
  const personal = budgetSummary(data.budgetItems, 'personal')
  const business = budgetSummary(data.budgetItems, 'business')
  const [budgetForm, setBudgetForm] = useState<Partial<BudgetItem> | null>(null)
  const [goalForm, setGoalForm] = useState<Partial<Goal> | null>(null)

  async function saveBudget(event: FormEvent) {
    event.preventDefault()
    if (!budgetForm?.name) return
    const payload = {
      name: budgetForm.name,
      scope: budgetForm.scope ?? 'personal',
      kind: budgetForm.kind ?? 'fixed_expense',
      monthly_amount: Number(budgetForm.monthly_amount ?? 0),
      notes: budgetForm.notes ?? null,
      updated_at: nowIso(),
    }
    if (budgetForm.id) await supabase.from('ap_budget_items').update(payload).eq('id', budgetForm.id)
    else await supabase.from('ap_budget_items').insert(payload)
    setBudgetForm(null)
    await refresh()
  }

  async function saveGoal(event: FormEvent) {
    event.preventDefault()
    if (!goalForm?.title) return
    const payload = {
      title: goalForm.title,
      horizon: goalForm.horizon ?? '1_year',
      target_amount: Number(goalForm.target_amount ?? 0),
      current_amount: Number(goalForm.current_amount ?? 0),
      target_date: goalForm.target_date || null,
      priority: Number(goalForm.priority ?? 2),
      linked_account_id: goalForm.linked_account_id || null,
      notes: goalForm.notes ?? null,
      updated_at: nowIso(),
    }
    if (goalForm.id) await supabase.from('ap_goals').update(payload).eq('id', goalForm.id)
    else await supabase.from('ap_goals').insert(payload)
    setGoalForm(null)
    await refresh()
  }

  const horizons: GoalHorizon[] = ['1_year', '2_year', '3_year', 'long_term']

  return (
    <div>
      <PageHeader
        title="Budget & Goals"
        subtitle="Monthly personal and business cash flow, plus 1–3 year savings targets."
        actions={
          <>
            <Button variant="secondary" type="button" onClick={() => setBudgetForm({ scope: 'personal', kind: 'fixed_expense', monthly_amount: 0 })}>
              Add budget item
            </Button>
            <Button type="button" onClick={() => setGoalForm({ horizon: '1_year', target_amount: 0, current_amount: 0, priority: 2 })}>
              Add goal
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <StatCard label="Personal surplus / deficit" value={money(personal.surplus)} hint={`Income ${money(personal.income)}`} />
        <StatCard label="Business surplus / deficit" value={money(business.surplus)} hint={`Income ${money(business.income)}`} />
      </div>

      <div className="card mt-6 table-wrap p-2">
        <table className="data">
          <thead>
            <tr>
              <th>Item</th>
              <th>Scope</th>
              <th>Kind</th>
              <th>Monthly</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.budgetItems.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td className="capitalize">{item.scope}</td>
                <td>{labelize(item.kind)}</td>
                <td>{moneyExact(item.monthly_amount)}</td>
                <td>
                  <div className="flex gap-2">
                    <Button variant="secondary" type="button" onClick={() => setBudgetForm(item)}>Edit</Button>
                    <Button variant="danger" type="button" onClick={() => void supabase.from('ap_budget_items').delete().eq('id', item.id).then(() => refresh())}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 space-y-6">
        {horizons.map((horizon) => (
          <div key={horizon}>
            <h2 className="mb-3 text-xl">{labelize(horizon)}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {data.goals.filter((goal) => goal.horizon === horizon).map((goal) => {
                const monthly = requiredMonthlySavings(goal)
                return (
                  <div key={goal.id} className="card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg">{goal.title}</h3>
                        <p className="muted text-sm">Target {formatDate(goal.target_date)}</p>
                      </div>
                      <Button variant="secondary" type="button" onClick={() => setGoalForm(goal)}>Edit</Button>
                    </div>
                    <div className="mt-3 text-sm">
                      {money(goal.current_amount)} of {money(goal.target_amount)}
                    </div>
                    <div className="mt-2"><ProgressBar value={goalProgress(goal)} /></div>
                    <p className="muted mt-2 text-sm">
                      Required monthly savings: {monthly == null ? 'Set a target date' : moneyExact(monthly)}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {budgetForm ? (
        <Modal title={budgetForm.id ? 'Edit budget item' : 'Add budget item'} onClose={() => setBudgetForm(null)}>
          <form className="grid gap-3" onSubmit={(event) => void saveBudget(event)}>
            <Field label="Name"><TextInput required value={budgetForm.name ?? ''} onChange={(e) => setBudgetForm({ ...budgetForm, name: e.target.value })} /></Field>
            <Field label="Scope">
              <SelectInput value={budgetForm.scope ?? 'personal'} onChange={(e) => setBudgetForm({ ...budgetForm, scope: e.target.value as Scope })}>
                <option value="personal">Personal</option>
                <option value="business">Business</option>
              </SelectInput>
            </Field>
            <Field label="Kind">
              <SelectInput value={budgetForm.kind ?? 'fixed_expense'} onChange={(e) => setBudgetForm({ ...budgetForm, kind: e.target.value as BudgetKind })}>
                <option value="income">Income</option>
                <option value="fixed_expense">Fixed expense</option>
                <option value="variable_expense">Variable expense</option>
                <option value="savings_transfer">Savings transfer</option>
              </SelectInput>
            </Field>
            <Field label="Monthly amount"><TextInput type="number" step="0.01" value={budgetForm.monthly_amount ?? 0} onChange={(e) => setBudgetForm({ ...budgetForm, monthly_amount: Number(e.target.value) })} /></Field>
            <Field label="Notes"><TextArea value={budgetForm.notes ?? ''} onChange={(e) => setBudgetForm({ ...budgetForm, notes: e.target.value })} /></Field>
            <Button type="submit">Save item</Button>
          </form>
        </Modal>
      ) : null}

      {goalForm ? (
        <Modal title={goalForm.id ? 'Edit goal' : 'Add goal'} onClose={() => setGoalForm(null)}>
          <form className="grid gap-3" onSubmit={(event) => void saveGoal(event)}>
            <Field label="Title"><TextInput required value={goalForm.title ?? ''} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} /></Field>
            <Field label="Horizon">
              <SelectInput value={goalForm.horizon ?? '1_year'} onChange={(e) => setGoalForm({ ...goalForm, horizon: e.target.value as GoalHorizon })}>
                {horizons.map((horizon) => <option key={horizon} value={horizon}>{labelize(horizon)}</option>)}
              </SelectInput>
            </Field>
            <Field label="Target amount"><TextInput type="number" step="0.01" value={goalForm.target_amount ?? 0} onChange={(e) => setGoalForm({ ...goalForm, target_amount: Number(e.target.value) })} /></Field>
            <Field label="Current amount"><TextInput type="number" step="0.01" value={goalForm.current_amount ?? 0} onChange={(e) => setGoalForm({ ...goalForm, current_amount: Number(e.target.value) })} /></Field>
            <Field label="Target date"><TextInput type="date" value={goalForm.target_date ?? ''} onChange={(e) => setGoalForm({ ...goalForm, target_date: e.target.value })} /></Field>
            <Field label="Linked account">
              <SelectInput value={goalForm.linked_account_id ?? ''} onChange={(e) => setGoalForm({ ...goalForm, linked_account_id: e.target.value || null })}>
                <option value="">None</option>
                {data.accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </SelectInput>
            </Field>
            <Field label="Notes"><TextArea value={goalForm.notes ?? ''} onChange={(e) => setGoalForm({ ...goalForm, notes: e.target.value })} /></Field>
            {goalForm.id ? (
              <Button variant="danger" type="button" onClick={() => void supabase.from('ap_goals').delete().eq('id', goalForm.id!).then(() => { setGoalForm(null); return refresh() })}>
                Delete goal
              </Button>
            ) : null}
            <Button type="submit">Save goal</Button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
