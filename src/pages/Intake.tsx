import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Field, PageHeader, SelectInput, TextArea, TextInput } from '../components/ui'
import { usePortal } from '../context/PortalContext'
import { moneyExact, nowIso } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Account, BudgetItem, Debt, Goal } from '../lib/types'

const STEPS = [
  'Profile & taxes',
  'Account balances',
  'Debts',
  'Monthly budget',
  '1–3 year goals',
]

export function Intake() {
  const { data, refresh } = usePortal()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const intake = data.intake

  const [profile, setProfile] = useState({
    client_name: '',
    filing_status: '',
    monthly_take_home: '',
    business_name: '',
    business_entity_type: '',
    tax_notes: '',
    review_cadence: 'monthly',
  })

  useEffect(() => {
    if (!intake) return
    setProfile({
      client_name: intake.client_name,
      filing_status: intake.filing_status ?? '',
      monthly_take_home: String(intake.monthly_take_home ?? 0),
      business_name: intake.business_name ?? '',
      business_entity_type: intake.business_entity_type ?? '',
      tax_notes: intake.tax_notes ?? '',
      review_cadence: intake.review_cadence ?? 'monthly',
    })
  }, [intake])

  const completion = useMemo(() => {
    return [
      Boolean(profile.filing_status && Number(profile.monthly_take_home) > 0),
      data.accounts.some((account) => account.balance !== 0 || account.last_updated_at),
      data.debts.length > 0,
      data.budgetItems.length > 0,
      data.goals.length > 0,
    ]
  }, [profile, data])

  async function saveProfile(markComplete = false) {
    setSaving(true)
    setMessage(null)
    const payload = {
      client_name: profile.client_name.trim() || 'Client',
      filing_status: profile.filing_status || null,
      monthly_take_home: Number(profile.monthly_take_home || 0),
      business_name: profile.business_name.trim() || null,
      business_entity_type: profile.business_entity_type.trim() || null,
      tax_notes: profile.tax_notes.trim() || null,
      review_cadence: profile.review_cadence,
      updated_at: nowIso(),
      completed_at: markComplete ? nowIso() : intake?.completed_at ?? null,
    }
    const query = intake
      ? supabase.from('ap_intake_profiles').update(payload).eq('id', intake.id)
      : supabase.from('ap_intake_profiles').insert(payload)
    const { error } = await query
    setSaving(false)
    if (error) setMessage(error.message)
    else {
      setMessage(markComplete ? 'Intake marked complete.' : 'Profile saved.')
      await refresh()
    }
  }

  async function saveAccount(account: Account, patch: Partial<Account>) {
    const { error } = await supabase
      .from('ap_accounts')
      .update({ ...patch, last_updated_at: nowIso() })
      .eq('id', account.id)
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function addAccount() {
    const { error } = await supabase.from('ap_accounts').insert({
      name: 'New account',
      scope: 'personal',
      category: 'other',
      status: 'active',
      balance: 0,
    })
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function addDebt() {
    const { error } = await supabase.from('ap_debts').insert({
      name: 'New debt',
      debt_type: 'credit_card',
      scope: 'personal',
      balance: 0,
      apr: 0,
      min_payment: 0,
      target_payment: 0,
    })
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function saveDebt(debt: Debt, patch: Partial<Debt>) {
    const { error } = await supabase.from('ap_debts').update({ ...patch, updated_at: nowIso() }).eq('id', debt.id)
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function addBudget() {
    const { error } = await supabase.from('ap_budget_items').insert({
      name: 'New budget item',
      scope: 'personal',
      kind: 'fixed_expense',
      monthly_amount: 0,
    })
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function saveBudget(item: BudgetItem, patch: Partial<BudgetItem>) {
    const { error } = await supabase
      .from('ap_budget_items')
      .update({ ...patch, updated_at: nowIso() })
      .eq('id', item.id)
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function addGoal() {
    const { error } = await supabase.from('ap_goals').insert({
      title: 'New goal',
      horizon: '1_year',
      target_amount: 0,
      current_amount: 0,
      priority: 2,
    })
    if (error) setMessage(error.message)
    else await refresh()
  }

  async function saveGoal(goal: Goal, patch: Partial<Goal>) {
    const { error } = await supabase.from('ap_goals').update({ ...patch, updated_at: nowIso() }).eq('id', goal.id)
    if (error) setMessage(error.message)
    else await refresh()
  }

  return (
    <div>
      <PageHeader
        title="Sit-Down Intake"
        subtitle="Walk through profile, balances, debts, cash flow, and goals together. Each step saves directly to the shared portal."
        actions={
          <Badge tone={intake?.completed_at ? 'good' : 'warn'}>
            {intake?.completed_at ? 'Intake complete' : 'Intake in progress'}
          </Badge>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <button
            key={label}
            type="button"
            className="btn"
            style={{
              background: step === index ? 'var(--accent)' : 'var(--surface)',
              color: step === index ? '#fff' : 'var(--ink)',
              borderColor: 'var(--line)',
            }}
            onClick={() => setStep(index)}
          >
            {index + 1}. {label}
            {completion[index] ? ' ✓' : ''}
          </button>
        ))}
      </div>

      {message ? <p className="mb-4">{message}</p> : null}

      {step === 0 ? (
        <div className="card grid gap-3 p-5">
          <Field label="Client name">
            <TextInput value={profile.client_name} onChange={(e) => setProfile({ ...profile, client_name: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Filing status">
              <SelectInput value={profile.filing_status} onChange={(e) => setProfile({ ...profile, filing_status: e.target.value })}>
                <option value="">Select…</option>
                <option value="single">Single</option>
                <option value="married_joint">Married filing jointly</option>
                <option value="married_separate">Married filing separately</option>
                <option value="head_of_household">Head of household</option>
              </SelectInput>
            </Field>
            <Field label="Monthly take-home pay">
              <TextInput type="number" step="0.01" value={profile.monthly_take_home} onChange={(e) => setProfile({ ...profile, monthly_take_home: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Business name">
              <TextInput value={profile.business_name} onChange={(e) => setProfile({ ...profile, business_name: e.target.value })} />
            </Field>
            <Field label="Business entity type">
              <SelectInput value={profile.business_entity_type} onChange={(e) => setProfile({ ...profile, business_entity_type: e.target.value })}>
                <option value="">Select…</option>
                <option value="sole_prop">Sole proprietorship</option>
                <option value="llc">LLC</option>
                <option value="s_corp">S corporation</option>
                <option value="c_corp">C corporation</option>
                <option value="other">Other</option>
              </SelectInput>
            </Field>
          </div>
          <Field label="Review cadence">
            <SelectInput value={profile.review_cadence} onChange={(e) => setProfile({ ...profile, review_cadence: e.target.value })}>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
            </SelectInput>
          </Field>
          <Field label="Tax notes">
            <TextArea value={profile.tax_notes} onChange={(e) => setProfile({ ...profile, tax_notes: e.target.value })} />
          </Field>
          <Button type="button" disabled={saving} onClick={() => void saveProfile(false)}>
            Save profile
          </Button>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-3">
          <p className="muted">
            Update the seeded accounts: 401(k), HSA, both high-yield savings accounts, planned Roth IRA,
            personal checking, and business checking. Add anything missing.
          </p>
          {data.accounts.map((account) => (
            <div key={account.id} className="card grid gap-3 p-4 md:grid-cols-4">
              <div>
                <div className="font-semibold">{account.name}</div>
                <div className="muted text-sm capitalize">{account.scope} · {account.status}</div>
              </div>
              <Field label="Balance">
                <TextInput
                  type="number"
                  step="0.01"
                  defaultValue={account.balance}
                  onBlur={(e) => void saveAccount(account, { balance: Number(e.target.value || 0) })}
                />
              </Field>
              <Field label="Monthly contribution">
                <TextInput
                  type="number"
                  step="0.01"
                  defaultValue={account.monthly_contrib}
                  onBlur={(e) => void saveAccount(account, { monthly_contrib: Number(e.target.value || 0) })}
                />
              </Field>
              <Field label="APY / return %">
                <TextInput
                  type="number"
                  step="0.001"
                  defaultValue={account.apy_or_return ?? ''}
                  onBlur={(e) =>
                    void saveAccount(account, {
                      apy_or_return: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>
          ))}
          <Button variant="secondary" type="button" onClick={() => void addAccount()}>
            Add missing account
          </Button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-3">
          {data.debts.length === 0 ? <p className="muted">No debts yet. Add credit cards and loans as you go.</p> : null}
          {data.debts.map((debt) => (
            <div key={debt.id} className="card grid gap-3 p-4 md:grid-cols-4">
              <Field label="Name">
                <TextInput defaultValue={debt.name} onBlur={(e) => void saveDebt(debt, { name: e.target.value })} />
              </Field>
              <Field label="Balance">
                <TextInput type="number" step="0.01" defaultValue={debt.balance} onBlur={(e) => void saveDebt(debt, { balance: Number(e.target.value || 0) })} />
              </Field>
              <Field label="APR %">
                <TextInput type="number" step="0.01" defaultValue={debt.apr} onBlur={(e) => void saveDebt(debt, { apr: Number(e.target.value || 0) })} />
              </Field>
              <Field label="Min / target payment">
                <div className="grid grid-cols-2 gap-2">
                  <TextInput type="number" step="0.01" defaultValue={debt.min_payment} onBlur={(e) => void saveDebt(debt, { min_payment: Number(e.target.value || 0) })} />
                  <TextInput type="number" step="0.01" defaultValue={debt.target_payment} onBlur={(e) => void saveDebt(debt, { target_payment: Number(e.target.value || 0) })} />
                </div>
              </Field>
            </div>
          ))}
          <Button variant="secondary" type="button" onClick={() => void addDebt()}>
            Add debt
          </Button>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-3">
          {data.budgetItems.map((item) => (
            <div key={item.id} className="card grid gap-3 p-4 md:grid-cols-4">
              <Field label="Name">
                <TextInput defaultValue={item.name} onBlur={(e) => void saveBudget(item, { name: e.target.value })} />
              </Field>
              <Field label="Scope">
                <SelectInput defaultValue={item.scope} onChange={(e) => void saveBudget(item, { scope: e.target.value as BudgetItem['scope'] })}>
                  <option value="personal">Personal</option>
                  <option value="business">Business</option>
                </SelectInput>
              </Field>
              <Field label="Kind">
                <SelectInput defaultValue={item.kind} onChange={(e) => void saveBudget(item, { kind: e.target.value as BudgetItem['kind'] })}>
                  <option value="income">Income</option>
                  <option value="fixed_expense">Fixed expense</option>
                  <option value="variable_expense">Variable expense</option>
                  <option value="savings_transfer">Savings transfer</option>
                </SelectInput>
              </Field>
              <Field label="Monthly amount">
                <TextInput type="number" step="0.01" defaultValue={item.monthly_amount} onBlur={(e) => void saveBudget(item, { monthly_amount: Number(e.target.value || 0) })} />
              </Field>
            </div>
          ))}
          <Button variant="secondary" type="button" onClick={() => void addBudget()}>
            Add budget item
          </Button>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-3">
          {data.goals.map((goal) => (
            <div key={goal.id} className="card grid gap-3 p-4 md:grid-cols-4">
              <Field label="Goal">
                <TextInput defaultValue={goal.title} onBlur={(e) => void saveGoal(goal, { title: e.target.value })} />
              </Field>
              <Field label="Horizon">
                <SelectInput defaultValue={goal.horizon} onChange={(e) => void saveGoal(goal, { horizon: e.target.value as Goal['horizon'] })}>
                  <option value="1_year">1 year</option>
                  <option value="2_year">2 year</option>
                  <option value="3_year">3 year</option>
                  <option value="long_term">Long term</option>
                </SelectInput>
              </Field>
              <Field label="Target / current">
                <div className="grid grid-cols-2 gap-2">
                  <TextInput type="number" step="0.01" defaultValue={goal.target_amount} onBlur={(e) => void saveGoal(goal, { target_amount: Number(e.target.value || 0) })} />
                  <TextInput type="number" step="0.01" defaultValue={goal.current_amount} onBlur={(e) => void saveGoal(goal, { current_amount: Number(e.target.value || 0) })} />
                </div>
              </Field>
              <Field label="Target date">
                <TextInput type="date" defaultValue={goal.target_date ?? ''} onBlur={(e) => void saveGoal(goal, { target_date: e.target.value || null })} />
              </Field>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" type="button" onClick={() => void addGoal()}>
              Add goal
            </Button>
            <Button type="button" disabled={saving} onClick={() => void saveProfile(true)}>
              Mark intake complete
            </Button>
          </div>
          <p className="muted text-sm">Current take-home on file: {moneyExact(Number(profile.monthly_take_home || 0))}</p>
        </div>
      ) : null}

      <div className="mt-6 flex justify-between">
        <Button variant="secondary" type="button" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
          Back
        </Button>
        <Button type="button" disabled={step === STEPS.length - 1} onClick={() => setStep((s) => s + 1)}>
          Next step
        </Button>
      </div>
    </div>
  )
}
