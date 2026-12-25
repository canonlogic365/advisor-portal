import { formatDate, moneyExact } from './format'
import { budgetSummary, computeTotals, goalProgress } from './finance'
import type { PortalData } from './types'

export function buildAiSnapshot(data: PortalData): string {
  const totals = computeTotals(data)
  const personalBudget = budgetSummary(data.budgetItems, 'personal')
  const businessBudget = budgetSummary(data.budgetItems, 'business')
  const openNotes = data.notes.filter((note) => note.status !== 'done')
  const recentImports = data.imports.slice(0, 5)
  const lines: string[] = []

  lines.push('# Advisor Review Snapshot')
  lines.push('')
  lines.push(`Generated: ${new Date().toLocaleString('en-US')}`)
  if (data.intake) {
    lines.push(`Client: ${data.intake.client_name}`)
    lines.push(`Filing status: ${data.intake.filing_status || 'Not set'}`)
    lines.push(`Review cadence: ${data.intake.review_cadence || 'Not set'}`)
    lines.push(`Intake complete: ${data.intake.completed_at ? formatDate(data.intake.completed_at) : 'In progress'}`)
  }
  lines.push('')
  lines.push('## Big picture')
  lines.push(`- Net worth: ${moneyExact(totals.netWorth)}`)
  lines.push(`- Total assets: ${moneyExact(totals.totalAssets)}`)
  lines.push(`- Personal assets: ${moneyExact(totals.personalAssets)}`)
  lines.push(`- Business assets: ${moneyExact(totals.businessAssets)}`)
  lines.push(`- Total debts: ${moneyExact(totals.totalDebts)}`)
  lines.push(`- Monthly net cash flow: ${moneyExact(totals.monthlyNetCashFlow)}`)
  lines.push('')
  lines.push('## Accounts')
  for (const account of data.accounts) {
    lines.push(
      `- ${account.name} (${account.scope}, ${account.category}, ${account.status}): ${moneyExact(account.balance)}` +
        `${account.apy_or_return != null ? `, APY/return ${account.apy_or_return}%` : ''}` +
        `${account.monthly_contrib ? `, monthly contrib ${moneyExact(account.monthly_contrib)}` : ''}` +
        `${account.employer_annual_contrib ? `, employer annual ${moneyExact(account.employer_annual_contrib)}` : ''}`,
    )
  }
  lines.push('')
  lines.push('## Debts')
  if (data.debts.length === 0) lines.push('- None recorded')
  for (const debt of data.debts) {
    lines.push(
      `- ${debt.name} (${debt.debt_type}, ${debt.scope}): ${moneyExact(debt.balance)} at ${debt.apr}% APR, min ${moneyExact(debt.min_payment)}, target ${moneyExact(debt.target_payment)}`,
    )
  }
  lines.push('')
  lines.push('## Budget')
  lines.push(
    `- Personal: income ${moneyExact(personalBudget.income)}, expenses ${moneyExact(personalBudget.fixed + personalBudget.variable)}, savings ${moneyExact(personalBudget.savings)}, surplus ${moneyExact(personalBudget.surplus)}`,
  )
  lines.push(
    `- Business: income ${moneyExact(businessBudget.income)}, expenses ${moneyExact(businessBudget.fixed + businessBudget.variable)}, savings ${moneyExact(businessBudget.savings)}, surplus ${moneyExact(businessBudget.surplus)}`,
  )
  lines.push('')
  lines.push('## Goals')
  if (data.goals.length === 0) lines.push('- None recorded')
  for (const goal of data.goals) {
    lines.push(
      `- ${goal.title} (${goal.horizon}): ${moneyExact(goal.current_amount)} / ${moneyExact(goal.target_amount)} (${goalProgress(goal).toFixed(0)}%), target ${goal.target_date || 'n/a'}`,
    )
  }
  lines.push('')
  lines.push('## Recent CSV imports')
  if (recentImports.length === 0) lines.push('- None yet')
  for (const item of recentImports) {
    lines.push(
      `- ${item.filename}: ${item.row_count} rows, inflow ${moneyExact(item.total_inflow)}, outflow ${moneyExact(item.total_outflow)}, ending balance ${item.ending_balance == null ? 'n/a' : moneyExact(item.ending_balance)}`,
    )
  }
  lines.push('')
  lines.push('## Open advisor notes')
  if (openNotes.length === 0) lines.push('- None open')
  for (const note of openNotes) {
    lines.push(`- [${note.status}] ${note.review_period} · ${note.category} · ${note.title}: ${note.body}`)
  }
  lines.push('')
  lines.push('## Suggested review prompts')
  lines.push('- What changed in cash flow since the last review?')
  lines.push('- Are planned accounts (especially Roth IRA) ready to open?')
  lines.push('- Which debts should be prioritized with avalanche vs snowball?')
  lines.push('- Are 1-3 year goals on track given current surplus?')
  return lines.join('\n')
}
