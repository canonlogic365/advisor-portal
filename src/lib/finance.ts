import { monthsUntil } from './format'
import type { Account, BudgetItem, Debt, Goal, PortalData } from './types'

export interface Totals {
  personalAssets: number
  businessAssets: number
  totalAssets: number
  totalDebts: number
  netWorth: number
  monthlyIncome: number
  monthlyExpenses: number
  monthlySavings: number
  monthlyNetCashFlow: number
}

export function countedAccounts(accounts: Account[]): Account[] {
  return accounts.filter((account) => account.status === 'active')
}

export function computeTotals(data: Pick<PortalData, 'accounts' | 'debts' | 'budgetItems'>): Totals {
  const active = countedAccounts(data.accounts)
  const personalAssets = active
    .filter((account) => account.scope === 'personal')
    .reduce((sum, account) => sum + account.balance, 0)
  const businessAssets = active
    .filter((account) => account.scope === 'business')
    .reduce((sum, account) => sum + account.balance, 0)
  const totalAssets = personalAssets + businessAssets
  const totalDebts = data.debts.reduce((sum, debt) => sum + debt.balance, 0)
  const monthlyIncome = data.budgetItems
    .filter((item) => item.kind === 'income')
    .reduce((sum, item) => sum + item.monthly_amount, 0)
  const monthlyExpenses = data.budgetItems
    .filter((item) => item.kind === 'fixed_expense' || item.kind === 'variable_expense')
    .reduce((sum, item) => sum + item.monthly_amount, 0)
  const monthlySavings = data.budgetItems
    .filter((item) => item.kind === 'savings_transfer')
    .reduce((sum, item) => sum + item.monthly_amount, 0)
  return {
    personalAssets,
    businessAssets,
    totalAssets,
    totalDebts,
    netWorth: totalAssets - totalDebts,
    monthlyIncome,
    monthlyExpenses,
    monthlySavings,
    monthlyNetCashFlow: monthlyIncome - monthlyExpenses - monthlySavings,
  }
}

export function budgetSummary(items: BudgetItem[], scope?: 'personal' | 'business') {
  const scoped = scope ? items.filter((item) => item.scope === scope) : items
  const income = scoped.filter((i) => i.kind === 'income').reduce((s, i) => s + i.monthly_amount, 0)
  const fixed = scoped
    .filter((i) => i.kind === 'fixed_expense')
    .reduce((s, i) => s + i.monthly_amount, 0)
  const variable = scoped
    .filter((i) => i.kind === 'variable_expense')
    .reduce((s, i) => s + i.monthly_amount, 0)
  const savings = scoped
    .filter((i) => i.kind === 'savings_transfer')
    .reduce((s, i) => s + i.monthly_amount, 0)
  return {
    income,
    fixed,
    variable,
    savings,
    surplus: income - fixed - variable - savings,
  }
}

export function goalProgress(goal: Goal): number {
  if (goal.target_amount <= 0) return 0
  return Math.min(100, Math.max(0, (goal.current_amount / goal.target_amount) * 100))
}

export function requiredMonthlySavings(goal: Goal): number | null {
  const remaining = Math.max(goal.target_amount - goal.current_amount, 0)
  const months = monthsUntil(goal.target_date)
  if (!months) return remaining > 0 ? remaining : 0
  return remaining / months
}

export interface PayoffResult {
  months: number
  totalInterest: number
  paidOff: boolean
  order: string[]
}

export function simulatePayoff(
  debts: Debt[],
  extraMonthly: number,
  strategy: 'avalanche' | 'snowball',
): PayoffResult {
  const working = debts
    .filter((debt) => debt.balance > 0)
    .map((debt) => ({
      id: debt.id,
      name: debt.name,
      balance: debt.balance,
      apr: debt.apr,
      min: Math.max(debt.min_payment, 0),
    }))

  if (working.length === 0) {
    return { months: 0, totalInterest: 0, paidOff: true, order: [] }
  }

  const order = [...working]
    .sort((a, b) =>
      strategy === 'avalanche' ? b.apr - a.apr || a.balance - b.balance : a.balance - b.balance || b.apr - a.apr,
    )
    .map((debt) => debt.name)

  let months = 0
  let totalInterest = 0
  const maxMonths = 600

  while (working.some((debt) => debt.balance > 0.01) && months < maxMonths) {
    months += 1
    for (const debt of working) {
      if (debt.balance <= 0) continue
      const interest = debt.balance * (debt.apr / 100 / 12)
      debt.balance += interest
      totalInterest += interest
    }

    let pool = extraMonthly
    for (const debt of working) {
      if (debt.balance <= 0) continue
      const payment = Math.min(debt.min, debt.balance)
      debt.balance -= payment
      pool += Math.max(debt.min - payment, 0)
    }

    const ranked = [...working]
      .filter((debt) => debt.balance > 0.01)
      .sort((a, b) =>
        strategy === 'avalanche' ? b.apr - a.apr || a.balance - b.balance : a.balance - b.balance || b.apr - a.apr,
      )

    for (const debt of ranked) {
      if (pool <= 0) break
      const payment = Math.min(pool, debt.balance)
      debt.balance -= payment
      pool -= payment
    }
  }

  return {
    months,
    totalInterest,
    paidOff: working.every((debt) => debt.balance <= 0.01),
    order,
  }
}

export function futureValue(principal: number, annualRatePct: number, years: number, annualContribution: number): number {
  const r = annualRatePct / 100
  if (years <= 0) return principal
  if (r === 0) return principal + annualContribution * years
  const growth = (1 + r) ** years
  return principal * growth + annualContribution * ((growth - 1) / r)
}

export function compareRothTraditional(input: {
  currentBalance: number
  annualContribution: number
  years: number
  annualReturnPct: number
  currentTaxRatePct: number
  retirementTaxRatePct: number
}) {
  const currentTax = input.currentTaxRatePct / 100
  const retirementTax = input.retirementTaxRatePct / 100
  const traditionalFuture = futureValue(
    input.currentBalance,
    input.annualReturnPct,
    input.years,
    input.annualContribution,
  )
  const rothContribution = input.annualContribution * (1 - currentTax)
  const rothFuture = futureValue(0, input.annualReturnPct, input.years, rothContribution)
  const traditionalAfterTax = traditionalFuture * (1 - retirementTax)
  return {
    traditionalFuture,
    traditionalAfterTax,
    rothFuture,
    rothAdvantage: rothFuture - traditionalAfterTax,
    taxSavingsNow: input.annualContribution * currentTax,
  }
}

export function projectHsa(input: {
  currentBalance: number
  monthlyPaycheck: number
  employerAnnual: number
  years: number
  annualReturnPct: number
}) {
  const annualContribution = input.monthlyPaycheck * 12 + input.employerAnnual
  const future = futureValue(input.currentBalance, input.annualReturnPct, input.years, annualContribution)
  const contributed = input.currentBalance + annualContribution * input.years
  return {
    annualContribution,
    future,
    contributed,
    growth: future - contributed,
  }
}
