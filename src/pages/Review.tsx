import { useMemo, useState, type FormEvent } from 'react'
import { Badge, Button, Field, Modal, PageHeader, SelectInput, StatCard, TextArea, TextInput } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { usePortal } from '../context/PortalContext'
import { compareRothTraditional, projectHsa } from '../lib/finance'
import { labelize, moneyExact, nowIso } from '../lib/format'
import { buildAiSnapshot } from '../lib/snapshot'
import { supabase } from '../lib/supabase'
import type { AdvisorNote, NoteCategory, NoteStatus } from '../lib/types'

const CATEGORIES: NoteCategory[] = ['general', 'tax', 'investing', 'debt', 'business', 'goal', 'action_item']

export function Review() {
  const { user } = useAuth()
  const { data, refresh } = usePortal()
  const [filter, setFilter] = useState<'all' | NoteCategory>('all')
  const [form, setForm] = useState<Partial<AdvisorNote> | null>(null)
  const [copied, setCopied] = useState(false)
  const snapshot = useMemo(() => buildAiSnapshot(data), [data])
  const hsa = data.accounts.find((account) => account.category === 'hsa')

  const [roth, setRoth] = useState({
    currentBalance: 0,
    annualContribution: 7000,
    years: 20,
    annualReturnPct: 7,
    currentTaxRatePct: 22,
    retirementTaxRatePct: 18,
  })
  const [hsaModel, setHsaModel] = useState({
    currentBalance: hsa?.balance ?? 0,
    monthlyPaycheck: hsa?.monthly_contrib ?? 0,
    employerAnnual: hsa?.employer_annual_contrib || 1000,
    years: 15,
    annualReturnPct: 6,
  })

  const rothResult = compareRothTraditional(roth)
  const hsaResult = projectHsa(hsaModel)
  const notes = data.notes.filter((note) => filter === 'all' || note.category === filter)

  async function saveNote(event: FormEvent) {
    event.preventDefault()
    if (!form?.title || !form.body || !form.review_period) return
    const payload = {
      review_period: form.review_period,
      title: form.title,
      category: form.category ?? 'general',
      body: form.body,
      status: form.status ?? 'open',
      author_email: user?.email ?? null,
      updated_at: nowIso(),
    }
    if (form.id) await supabase.from('ap_advisor_notes').update(payload).eq('id', form.id)
    else await supabase.from('ap_advisor_notes').insert(payload)
    setForm(null)
    await refresh()
  }

  async function cycleStatus(note: AdvisorNote) {
    const next: NoteStatus = note.status === 'open' ? 'in_progress' : note.status === 'in_progress' ? 'done' : 'open'
    await supabase.from('ap_advisor_notes').update({ status: next, updated_at: nowIso() }).eq('id', note.id)
    await refresh()
  }

  async function copySnapshot() {
    await navigator.clipboard.writeText(snapshot)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function downloadSnapshot() {
    const blob = new Blob([snapshot], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `advisor-review-${new Date().toISOString().slice(0, 10)}.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <PageHeader
        title="Advisor Review"
        subtitle="Notes, action items, what-if models, and a one-click snapshot for monthly or quarterly reviews."
        actions={
          <Button type="button" onClick={() => setForm({ review_period: new Date().toISOString().slice(0, 7), category: 'action_item', status: 'open' })}>
            Add note
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button type="button" variant={filter === 'all' ? 'primary' : 'secondary'} onClick={() => setFilter('all')}>All</Button>
        {CATEGORIES.map((category) => (
          <Button key={category} type="button" variant={filter === category ? 'primary' : 'secondary'} onClick={() => setFilter(category)}>
            {labelize(category)}
          </Button>
        ))}
      </div>

      <div className="space-y-3">
        {notes.map((note) => (
          <div key={note.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-semibold">{note.title}</div>
                <div className="muted text-sm">{note.review_period} · {labelize(note.category)}</div>
              </div>
              <div className="flex gap-2">
                <Badge tone={note.status === 'done' ? 'good' : 'warn'}>{labelize(note.status)}</Badge>
                <Button variant="secondary" type="button" onClick={() => void cycleStatus(note)}>Toggle status</Button>
                <Button variant="secondary" type="button" onClick={() => setForm(note)}>Edit</Button>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-wrap">{note.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-4 xl:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-xl">Roth IRA vs Traditional IRA</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Annual contribution"><TextInput type="number" value={roth.annualContribution} onChange={(e) => setRoth({ ...roth, annualContribution: Number(e.target.value) })} /></Field>
            <Field label="Years"><TextInput type="number" value={roth.years} onChange={(e) => setRoth({ ...roth, years: Number(e.target.value) })} /></Field>
            <Field label="Expected return %"><TextInput type="number" value={roth.annualReturnPct} onChange={(e) => setRoth({ ...roth, annualReturnPct: Number(e.target.value) })} /></Field>
            <Field label="Current tax rate %"><TextInput type="number" value={roth.currentTaxRatePct} onChange={(e) => setRoth({ ...roth, currentTaxRatePct: Number(e.target.value) })} /></Field>
            <Field label="Retirement tax rate %"><TextInput type="number" value={roth.retirementTaxRatePct} onChange={(e) => setRoth({ ...roth, retirementTaxRatePct: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 grid gap-3">
            <StatCard label="Traditional after tax" value={moneyExact(rothResult.traditionalAfterTax)} hint={`Pre-tax future ${moneyExact(rothResult.traditionalFuture)}`} />
            <StatCard label="Roth future value" value={moneyExact(rothResult.rothFuture)} hint={`Roth advantage ${moneyExact(rothResult.rothAdvantage)}`} />
          </div>
        </div>

        <div className="card p-5">
          <h2 className="text-xl">HSA investment growth</h2>
          <p className="muted mt-1 text-sm">Includes employer contribution and paycheck deposits.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Current balance"><TextInput type="number" value={hsaModel.currentBalance} onChange={(e) => setHsaModel({ ...hsaModel, currentBalance: Number(e.target.value) })} /></Field>
            <Field label="Monthly paycheck contribution"><TextInput type="number" value={hsaModel.monthlyPaycheck} onChange={(e) => setHsaModel({ ...hsaModel, monthlyPaycheck: Number(e.target.value) })} /></Field>
            <Field label="Employer annual contribution"><TextInput type="number" value={hsaModel.employerAnnual} onChange={(e) => setHsaModel({ ...hsaModel, employerAnnual: Number(e.target.value) })} /></Field>
            <Field label="Years"><TextInput type="number" value={hsaModel.years} onChange={(e) => setHsaModel({ ...hsaModel, years: Number(e.target.value) })} /></Field>
            <Field label="Expected return %"><TextInput type="number" value={hsaModel.annualReturnPct} onChange={(e) => setHsaModel({ ...hsaModel, annualReturnPct: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4">
            <StatCard
              label="Projected HSA value"
              value={moneyExact(hsaResult.future)}
              hint={`Annual deposits ${moneyExact(hsaResult.annualContribution)} · growth ${moneyExact(hsaResult.growth)}`}
            />
          </div>
        </div>
      </div>

      <div className="card mt-6 p-5">
        <h2 className="text-xl">AI Review Snapshot</h2>
        <p className="muted mt-1">Copy or download a Markdown report of the current picture for modeling in an AI assistant.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" onClick={() => void copySnapshot()}>{copied ? 'Copied' : 'Copy snapshot'}</Button>
          <Button variant="secondary" type="button" onClick={downloadSnapshot}>Download snapshot</Button>
        </div>
        <pre className="mt-4 max-h-80 overflow-auto rounded-xl p-4 text-sm" style={{ background: 'var(--surface-2)' }}>{snapshot}</pre>
      </div>

      {form ? (
        <Modal title={form.id ? 'Edit note' : 'Add note'} onClose={() => setForm(null)}>
          <form className="grid gap-3" onSubmit={(event) => void saveNote(event)}>
            <Field label="Review period"><TextInput required value={form.review_period ?? ''} onChange={(e) => setForm({ ...form, review_period: e.target.value })} /></Field>
            <Field label="Title"><TextInput required value={form.title ?? ''} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Category">
              <SelectInput value={form.category ?? 'general'} onChange={(e) => setForm({ ...form, category: e.target.value as NoteCategory })}>
                {CATEGORIES.map((category) => <option key={category} value={category}>{labelize(category)}</option>)}
              </SelectInput>
            </Field>
            <Field label="Status">
              <SelectInput value={form.status ?? 'open'} onChange={(e) => setForm({ ...form, status: e.target.value as NoteStatus })}>
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </SelectInput>
            </Field>
            <Field label="Body"><TextArea required value={form.body ?? ''} onChange={(e) => setForm({ ...form, body: e.target.value })} /></Field>
            {form.id ? (
              <Button variant="danger" type="button" onClick={() => void supabase.from('ap_advisor_notes').delete().eq('id', form.id!).then(() => { setForm(null); return refresh() })}>
                Delete note
              </Button>
            ) : null}
            <Button type="submit">Save note</Button>
          </form>
        </Modal>
      ) : null}
    </div>
  )
}
