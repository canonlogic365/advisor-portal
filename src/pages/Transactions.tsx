import { useMemo, useState } from 'react'
import { Button, Field, PageHeader, SelectInput, TextInput } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { usePortal } from '../context/PortalContext'
import { guessMapping, mapRows, parseCsv, summarizeMapped, type ColumnMapping, type CsvRow } from '../lib/csv'
import { formatDate, formatDateTime, moneyExact, nowIso } from '../lib/format'
import { supabase } from '../lib/supabase'
import type { Scope } from '../lib/types'

export function Transactions() {
  const { user } = useAuth()
  const { data, refresh } = usePortal()
  const [filename, setFilename] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<CsvRow[]>([])
  const [mapping, setMapping] = useState<ColumnMapping | null>(null)
  const [accountId, setAccountId] = useState('')
  const [scope, setScope] = useState<Scope>('personal')
  const [updateBalance, setUpdateBalance] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [search, setSearch] = useState('')
  const [txScope, setTxScope] = useState<'all' | Scope>('all')
  const [txAccount, setTxAccount] = useState('all')

  const mapped = useMemo(() => (mapping ? mapRows(rows, mapping) : []), [rows, mapping])
  const preview = mapped.slice(0, 10)
  const summary = useMemo(() => summarizeMapped(mapped), [mapped])

  const filteredTx = data.transactions.filter((tx) => {
    const matchesSearch = `${tx.description ?? ''} ${tx.category ?? ''}`.toLowerCase().includes(search.toLowerCase())
    const matchesScope = txScope === 'all' || tx.scope === txScope
    const matchesAccount = txAccount === 'all' || tx.account_id === txAccount
    return matchesSearch && matchesScope && matchesAccount
  })

  async function handleFile(file: File) {
    const text = await file.text()
    const parsed = parseCsv(text)
    setFilename(file.name)
    setHeaders(parsed.headers)
    setRows(parsed.rows)
    setMapping(guessMapping(parsed.headers))
    setMessage(`Loaded ${parsed.rows.length} rows from ${file.name}.`)
  }

  async function saveImport() {
    if (!mapping || !accountId) {
      setMessage('Choose a target account and confirm the column mapping.')
      return
    }
    setBusy(true)
    setMessage(null)
    const account = data.accounts.find((item) => item.id === accountId)
    const { data: inserted, error } = await supabase
      .from('ap_csv_imports')
      .insert({
        account_id: accountId,
        filename,
        row_count: summary.row_count,
        total_inflow: summary.total_inflow,
        total_outflow: summary.total_outflow,
        ending_balance: summary.ending_balance,
        imported_by: user?.email ?? null,
        summary_json: { mapping, scope },
      })
      .select('id')
      .single()

    if (error || !inserted) {
      setBusy(false)
      setMessage(error?.message ?? 'Could not save the import.')
      return
    }

    const payload = mapped.map((row) => ({
      import_id: inserted.id,
      account_id: accountId,
      tx_date: row.tx_date,
      description: row.description,
      amount: row.amount,
      category: row.category,
      scope,
    }))

    for (let i = 0; i < payload.length; i += 200) {
      const chunk = payload.slice(i, i + 200)
      const { error: txError } = await supabase.from('ap_transactions').insert(chunk)
      if (txError) {
        setBusy(false)
        setMessage(txError.message)
        return
      }
    }

    if (updateBalance && summary.ending_balance != null && account) {
      await supabase
        .from('ap_accounts')
        .update({ balance: summary.ending_balance, last_updated_at: nowIso() })
        .eq('id', account.id)
    }

    setBusy(false)
    setMessage(`Saved ${summary.row_count} transactions.`)
    setRows([])
    setHeaders([])
    setMapping(null)
    await refresh()
  }

  return (
    <div>
      <PageHeader
        title="CSV Export Upload"
        subtitle="Drop a bank or card export, map the columns, preview the first rows, and save the activity."
      />

      <div
        className="card mb-6 border-dashed p-8 text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          const file = event.dataTransfer.files[0]
          if (file) void handleFile(file)
        }}
      >
        <p className="font-semibold">Drag and drop a CSV file here</p>
        <p className="muted mt-1 text-sm">Quoted fields are supported.</p>
        <input
          className="mt-4"
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void handleFile(file)
          }}
        />
      </div>

      {mapping ? (
        <div className="card mb-6 grid gap-3 p-5">
          <h2 className="text-xl">Column mapping</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Date">
              <SelectInput value={mapping.date} onChange={(e) => setMapping({ ...mapping, date: e.target.value })}>
                <option value="">None</option>
                {headers.map((header) => <option key={header}>{header}</option>)}
              </SelectInput>
            </Field>
            <Field label="Description">
              <SelectInput value={mapping.description} onChange={(e) => setMapping({ ...mapping, description: e.target.value })}>
                <option value="">None</option>
                {headers.map((header) => <option key={header}>{header}</option>)}
              </SelectInput>
            </Field>
            <Field label="Amount mode">
              <SelectInput
                value={mapping.amountMode}
                onChange={(e) => setMapping({ ...mapping, amountMode: e.target.value as ColumnMapping['amountMode'] })}
              >
                <option value="signed">Single amount column</option>
                <option value="debit_credit">Debit and credit columns</option>
              </SelectInput>
            </Field>
            {mapping.amountMode === 'signed' ? (
              <Field label="Amount">
                <SelectInput value={mapping.amount} onChange={(e) => setMapping({ ...mapping, amount: e.target.value })}>
                  <option value="">None</option>
                  {headers.map((header) => <option key={header}>{header}</option>)}
                </SelectInput>
              </Field>
            ) : (
              <>
                <Field label="Debit">
                  <SelectInput value={mapping.debit} onChange={(e) => setMapping({ ...mapping, debit: e.target.value })}>
                    <option value="">None</option>
                    {headers.map((header) => <option key={header}>{header}</option>)}
                  </SelectInput>
                </Field>
                <Field label="Credit">
                  <SelectInput value={mapping.credit} onChange={(e) => setMapping({ ...mapping, credit: e.target.value })}>
                    <option value="">None</option>
                    {headers.map((header) => <option key={header}>{header}</option>)}
                  </SelectInput>
                </Field>
              </>
            )}
            <Field label="Balance (optional)">
              <SelectInput value={mapping.balance} onChange={(e) => setMapping({ ...mapping, balance: e.target.value })}>
                <option value="">None</option>
                {headers.map((header) => <option key={header}>{header}</option>)}
              </SelectInput>
            </Field>
            <Field label="Category (optional)">
              <SelectInput value={mapping.category} onChange={(e) => setMapping({ ...mapping, category: e.target.value })}>
                <option value="">None</option>
                {headers.map((header) => <option key={header}>{header}</option>)}
              </SelectInput>
            </Field>
            <Field label="Target account">
              <SelectInput value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                <option value="">Select account…</option>
                {data.accounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.name}</option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Scope">
              <SelectInput value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
                <option value="personal">Personal</option>
                <option value="business">Business</option>
              </SelectInput>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={updateBalance} onChange={(e) => setUpdateBalance(e.target.checked)} />
            Update the account balance from the CSV ending balance
            {summary.ending_balance != null ? ` (${moneyExact(summary.ending_balance)})` : ''}
          </label>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Amount</th>
                  <th>Category</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row, index) => (
                  <tr key={`${row.description}-${index}`}>
                    <td>{row.tx_date || '—'}</td>
                    <td>{row.description}</td>
                    <td>{moneyExact(row.amount)}</td>
                    <td>{row.category || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted text-sm">
            Previewing {preview.length} of {mapped.length} rows · inflow {moneyExact(summary.total_inflow)} · outflow {moneyExact(summary.total_outflow)}
          </p>
          <Button type="button" disabled={busy} onClick={() => void saveImport()}>
            {busy ? 'Saving…' : 'Save import and transactions'}
          </Button>
        </div>
      ) : null}

      {message ? <p className="mb-4">{message}</p> : null}

      <div className="card mb-6 table-wrap p-2">
        <h2 className="px-3 pt-3 text-xl">Import history</h2>
        <table className="data">
          <thead>
            <tr>
              <th>File</th>
              <th>Rows</th>
              <th>In / out</th>
              <th>Ending balance</th>
              <th>Imported</th>
            </tr>
          </thead>
          <tbody>
            {data.imports.map((item) => (
              <tr key={item.id}>
                <td>{item.filename}</td>
                <td>{item.row_count}</td>
                <td>{moneyExact(item.total_inflow)} / {moneyExact(item.total_outflow)}</td>
                <td>{item.ending_balance == null ? '—' : moneyExact(item.ending_balance)}</td>
                <td>{formatDateTime(item.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card p-4">
        <h2 className="mb-3 text-xl">Transactions</h2>
        <div className="mb-3 grid gap-3 md:grid-cols-3">
          <TextInput placeholder="Search description or category" value={search} onChange={(e) => setSearch(e.target.value)} />
          <SelectInput value={txScope} onChange={(e) => setTxScope(e.target.value as 'all' | Scope)}>
            <option value="all">All scopes</option>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
          </SelectInput>
          <SelectInput value={txAccount} onChange={(e) => setTxAccount(e.target.value)}>
            <option value="all">All accounts</option>
            {data.accounts.map((account) => (
              <option key={account.id} value={account.id}>{account.name}</option>
            ))}
          </SelectInput>
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Category</th>
                <th>Scope</th>
              </tr>
            </thead>
            <tbody>
              {filteredTx.map((tx) => (
                <tr key={tx.id}>
                  <td>{formatDate(tx.tx_date)}</td>
                  <td>{tx.description}</td>
                  <td>{moneyExact(tx.amount)}</td>
                  <td>{tx.category || '—'}</td>
                  <td className="capitalize">{tx.scope}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
