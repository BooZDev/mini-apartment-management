export type ExpenseCategory = {
  id: string
  name: string
  isActive: boolean
}

export type Expense = {
  id: string
  spentOn: string
  categoryId: string
  categoryName: string
  amount: number
  description: string | null
  recordedBy: { id: string; fullName: string }
  recordedAt: string
}

export type ExpenseFilters = {
  fromDate?: string
  toDate?: string
  categoryId?: string
}

export type ExpenseQuery = ExpenseFilters & {
  page: number
  pageSize: number
}

export type CreateExpensePayload = {
  spentOn: string
  categoryId: string
  amount: number
  description?: string | null
}

export type CreateExpenseCategoryPayload = { name: string }

export const MAX_EXPENSE_AMOUNT = 10_000_000_000
