export type MemberRole = 'advisor' | 'client'
export type Scope = 'personal' | 'business'
export type AccountCategory =
  | 'checking'
  | 'savings'
  | 'hysa'
  | '401k'
  | 'hsa'
  | 'roth_ira'
  | 'traditional_ira'
  | 'brokerage'
  | 'other'
export type AccountStatus = 'active' | 'planned' | 'closed'
export type DebtType =
  | 'credit_card'
  | 'auto'
  | 'student'
  | 'personal_loan'
  | 'business_loan'
  | 'mortgage'
  | 'other'
export type BudgetKind = 'income' | 'fixed_expense' | 'variable_expense' | 'savings_transfer'
export type GoalHorizon = '1_year' | '2_year' | '3_year' | 'long_term'
export type NoteCategory =
  | 'general'
  | 'tax'
  | 'investing'
  | 'debt'
  | 'business'
  | 'goal'
  | 'action_item'
export type NoteStatus = 'open' | 'in_progress' | 'done'

export type ViewId =
  | 'dashboard'
  | 'intake'
  | 'accounts'
  | 'transactions'
  | 'debts'
  | 'budget'
  | 'review'
  | 'settings'

export interface Member {
  id: string
  email: string
  user_id: string | null
  display_name: string | null
  role: MemberRole
  created_at: string | null
}

export interface IntakeProfile {
  id: string
  client_name: string
  filing_status: string | null
  monthly_take_home: number
  business_name: string | null
  business_entity_type: string | null
  tax_notes: string | null
  review_cadence: string | null
  completed_at: string | null
  updated_at: string | null
}

export interface Account {
  id: string
  name: string
  institution: string | null
  scope: Scope
  category: AccountCategory
  balance: number
  apy_or_return: number | null
  employer_annual_contrib: number
  monthly_contrib: number
  status: AccountStatus
  notes: string | null
  last_updated_at: string | null
  created_at: string | null
}

export interface Debt {
  id: string
  name: string
  lender: string | null
  scope: Scope
  debt_type: DebtType
  balance: number
  apr: number
  min_payment: number
  target_payment: number
  credit_limit: number | null
  due_day: number | null
  notes: string | null
  updated_at: string | null
  created_at: string | null
}

export interface BudgetItem {
  id: string
  name: string
  scope: Scope
  kind: BudgetKind
  monthly_amount: number
  notes: string | null
  updated_at: string | null
}

export interface Goal {
  id: string
  title: string
  horizon: GoalHorizon
  target_amount: number
  current_amount: number
  target_date: string | null
  priority: number
  linked_account_id: string | null
  notes: string | null
  updated_at: string | null
  created_at: string | null
}

export interface CsvImport {
  id: string
  account_id: string | null
  filename: string
  row_count: number
  total_inflow: number
  total_outflow: number
  ending_balance: number | null
  imported_by: string | null
  summary_json: Record<string, unknown> | null
  created_at: string | null
}

export interface Transaction {
  id: string
  import_id: string | null
  account_id: string | null
  tx_date: string | null
  description: string | null
  amount: number
  category: string | null
  scope: Scope
  created_at: string | null
}

export interface AdvisorNote {
  id: string
  review_period: string
  title: string
  category: NoteCategory
  body: string
  status: NoteStatus
  author_email: string | null
  created_at: string | null
  updated_at: string | null
}

export interface BalanceSnapshot {
  id: string
  snapshot_date: string
  total_assets: number
  total_debts: number
  net_worth: number
  personal_assets: number
  business_assets: number
  notes: string | null
  created_at: string | null
}

export interface PortalData {
  members: Member[]
  intake: IntakeProfile | null
  accounts: Account[]
  debts: Debt[]
  budgetItems: BudgetItem[]
  goals: Goal[]
  imports: CsvImport[]
  transactions: Transaction[]
  notes: AdvisorNote[]
  snapshots: BalanceSnapshot[]
}
