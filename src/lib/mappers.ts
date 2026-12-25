import { toNumber, toNumberOrNull } from './format'
import type {
  Account,
  AccountCategory,
  AccountStatus,
  AdvisorNote,
  BalanceSnapshot,
  BudgetItem,
  BudgetKind,
  CsvImport,
  Debt,
  DebtType,
  Goal,
  GoalHorizon,
  IntakeProfile,
  Member,
  MemberRole,
  NoteCategory,
  NoteStatus,
  Scope,
  Transaction,
} from './types'

function asScope(value: unknown): Scope {
  return value === 'business' ? 'business' : 'personal'
}

export function mapMember(row: Record<string, unknown>): Member {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    user_id: row.user_id ? String(row.user_id) : null,
    display_name: row.display_name ? String(row.display_name) : null,
    role: (row.role === 'client' ? 'client' : 'advisor') as MemberRole,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapIntake(row: Record<string, unknown>): IntakeProfile {
  return {
    id: String(row.id),
    client_name: String(row.client_name ?? ''),
    filing_status: row.filing_status ? String(row.filing_status) : null,
    monthly_take_home: toNumber(row.monthly_take_home),
    business_name: row.business_name ? String(row.business_name) : null,
    business_entity_type: row.business_entity_type ? String(row.business_entity_type) : null,
    tax_notes: row.tax_notes ? String(row.tax_notes) : null,
    review_cadence: row.review_cadence ? String(row.review_cadence) : null,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
  }
}

export function mapAccount(row: Record<string, unknown>): Account {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    institution: row.institution ? String(row.institution) : null,
    scope: asScope(row.scope),
    category: String(row.category ?? 'other') as AccountCategory,
    balance: toNumber(row.balance),
    apy_or_return: toNumberOrNull(row.apy_or_return),
    employer_annual_contrib: toNumber(row.employer_annual_contrib),
    monthly_contrib: toNumber(row.monthly_contrib),
    status: String(row.status ?? 'active') as AccountStatus,
    notes: row.notes ? String(row.notes) : null,
    last_updated_at: row.last_updated_at ? String(row.last_updated_at) : null,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapDebt(row: Record<string, unknown>): Debt {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    lender: row.lender ? String(row.lender) : null,
    scope: asScope(row.scope),
    debt_type: String(row.debt_type ?? 'other') as DebtType,
    balance: toNumber(row.balance),
    apr: toNumber(row.apr),
    min_payment: toNumber(row.min_payment),
    target_payment: toNumber(row.target_payment),
    credit_limit: toNumberOrNull(row.credit_limit),
    due_day: row.due_day == null ? null : toNumber(row.due_day),
    notes: row.notes ? String(row.notes) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapBudget(row: Record<string, unknown>): BudgetItem {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    scope: asScope(row.scope),
    kind: String(row.kind ?? 'variable_expense') as BudgetKind,
    monthly_amount: toNumber(row.monthly_amount),
    notes: row.notes ? String(row.notes) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
  }
}

export function mapGoal(row: Record<string, unknown>): Goal {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    horizon: String(row.horizon ?? '1_year') as GoalHorizon,
    target_amount: toNumber(row.target_amount),
    current_amount: toNumber(row.current_amount),
    target_date: row.target_date ? String(row.target_date) : null,
    priority: toNumber(row.priority, 2),
    linked_account_id: row.linked_account_id ? String(row.linked_account_id) : null,
    notes: row.notes ? String(row.notes) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapImport(row: Record<string, unknown>): CsvImport {
  return {
    id: String(row.id),
    account_id: row.account_id ? String(row.account_id) : null,
    filename: String(row.filename ?? ''),
    row_count: toNumber(row.row_count),
    total_inflow: toNumber(row.total_inflow),
    total_outflow: toNumber(row.total_outflow),
    ending_balance: toNumberOrNull(row.ending_balance),
    imported_by: row.imported_by ? String(row.imported_by) : null,
    summary_json:
      row.summary_json && typeof row.summary_json === 'object'
        ? (row.summary_json as Record<string, unknown>)
        : null,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    import_id: row.import_id ? String(row.import_id) : null,
    account_id: row.account_id ? String(row.account_id) : null,
    tx_date: row.tx_date ? String(row.tx_date) : null,
    description: row.description ? String(row.description) : null,
    amount: toNumber(row.amount),
    category: row.category ? String(row.category) : null,
    scope: asScope(row.scope),
    created_at: row.created_at ? String(row.created_at) : null,
  }
}

export function mapNote(row: Record<string, unknown>): AdvisorNote {
  return {
    id: String(row.id),
    review_period: String(row.review_period ?? ''),
    title: String(row.title ?? ''),
    category: String(row.category ?? 'general') as NoteCategory,
    body: String(row.body ?? ''),
    status: String(row.status ?? 'open') as NoteStatus,
    author_email: row.author_email ? String(row.author_email) : null,
    created_at: row.created_at ? String(row.created_at) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
  }
}

export function mapSnapshot(row: Record<string, unknown>): BalanceSnapshot {
  return {
    id: String(row.id),
    snapshot_date: String(row.snapshot_date ?? ''),
    total_assets: toNumber(row.total_assets),
    total_debts: toNumber(row.total_debts),
    net_worth: toNumber(row.net_worth),
    personal_assets: toNumber(row.personal_assets),
    business_assets: toNumber(row.business_assets),
    notes: row.notes ? String(row.notes) : null,
    created_at: row.created_at ? String(row.created_at) : null,
  }
}
