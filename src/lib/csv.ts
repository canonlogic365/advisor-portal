import Papa from 'papaparse'
import { toNumber } from './format'

export interface CsvRow {
  [key: string]: string
}

export interface ColumnMapping {
  date: string
  description: string
  amount: string
  debit: string
  credit: string
  balance: string
  category: string
  amountMode: 'signed' | 'debit_credit'
}

export interface ParsedTransaction {
  tx_date: string | null
  description: string
  amount: number
  category: string | null
  balance: number | null
}

const DATE_HINTS = ['date', 'posted', 'transaction date', 'trans date', 'posting date']
const DESC_HINTS = ['description', 'memo', 'payee', 'name', 'details', 'narrative']
const AMOUNT_HINTS = ['amount', 'transaction amount', 'value']
const DEBIT_HINTS = ['debit', 'withdrawal', 'withdrawals', 'outflow']
const CREDIT_HINTS = ['credit', 'deposit', 'deposits', 'inflow']
const BALANCE_HINTS = ['balance', 'running balance', 'ending balance']
const CATEGORY_HINTS = ['category', 'type']

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase()
}

function findHeader(headers: string[], hints: string[]): string {
  const normalized = headers.map((header) => ({ header, key: normalizeHeader(header) }))
  for (const hint of hints) {
    const exact = normalized.find((item) => item.key === hint)
    if (exact) return exact.header
  }
  for (const hint of hints) {
    const partial = normalized.find((item) => item.key.includes(hint))
    if (partial) return partial.header
  }
  return ''
}

export function parseCsv(text: string): { headers: string[]; rows: CsvRow[] } {
  const result = Papa.parse<CsvRow>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })
  const headers = (result.meta.fields ?? []).filter(Boolean)
  const rows = (result.data ?? []).filter((row) =>
    Object.values(row).some((value) => String(value ?? '').trim() !== ''),
  )
  return { headers, rows }
}

export function guessMapping(headers: string[]): ColumnMapping {
  const debit = findHeader(headers, DEBIT_HINTS)
  const credit = findHeader(headers, CREDIT_HINTS)
  const amount = findHeader(headers, AMOUNT_HINTS)
  return {
    date: findHeader(headers, DATE_HINTS),
    description: findHeader(headers, DESC_HINTS),
    amount,
    debit,
    credit,
    balance: findHeader(headers, BALANCE_HINTS),
    category: findHeader(headers, CATEGORY_HINTS),
    amountMode: !amount && (debit || credit) ? 'debit_credit' : 'signed',
  }
}

function parseDate(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const us = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/)
  if (us) {
    const year = us[3].length === 2 ? `20${us[3]}` : us[3]
    return `${year}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`
  }
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().slice(0, 10)
}

function parseMoney(value: string): number {
  const cleaned = value.replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1')
  return toNumber(cleaned)
}

export function mapRows(rows: CsvRow[], mapping: ColumnMapping): ParsedTransaction[] {
  return rows
    .map((row) => {
      let amount = 0
      if (mapping.amountMode === 'debit_credit') {
        const debit = mapping.debit ? parseMoney(row[mapping.debit] ?? '') : 0
        const credit = mapping.credit ? parseMoney(row[mapping.credit] ?? '') : 0
        amount = credit - Math.abs(debit)
      } else if (mapping.amount) {
        amount = parseMoney(row[mapping.amount] ?? '')
      }
      const description = mapping.description ? String(row[mapping.description] ?? '').trim() : ''
      const category = mapping.category ? String(row[mapping.category] ?? '').trim() : ''
      const balanceRaw = mapping.balance ? String(row[mapping.balance] ?? '').trim() : ''
      return {
        tx_date: mapping.date ? parseDate(String(row[mapping.date] ?? '')) : null,
        description,
        amount,
        category: category || null,
        balance: balanceRaw ? parseMoney(balanceRaw) : null,
      }
    })
    .filter((row) => row.description || row.amount !== 0)
}

export function summarizeMapped(rows: ParsedTransaction[]) {
  const total_inflow = rows.filter((row) => row.amount > 0).reduce((sum, row) => sum + row.amount, 0)
  const total_outflow = rows
    .filter((row) => row.amount < 0)
    .reduce((sum, row) => sum + Math.abs(row.amount), 0)
  const lastWithBalance = [...rows].reverse().find((row) => row.balance != null)
  return {
    row_count: rows.length,
    total_inflow,
    total_outflow,
    ending_balance: lastWithBalance?.balance ?? null,
  }
}
