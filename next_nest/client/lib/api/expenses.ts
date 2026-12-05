import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateExpenseCategoryPayload,
  CreateExpensePayload,
  Expense,
  ExpenseCategory,
  ExpenseQuery,
} from "@/lib/types/expenses"

export async function getExpenses(params: ExpenseQuery, signal: AbortSignal) {
  const response = await api.get<Paginated<Expense>>("/expenses", { params, signal })
  return response.data
}

export async function getExpenseCategories(signal: AbortSignal) {
  const response = await api.get<ApiData<ExpenseCategory[]>>("/expense-categories", { signal })
  return response.data.data
}

export async function createExpense(payload: CreateExpensePayload) {
  const response = await api.post<ApiData<Expense>>("/expenses", payload)
  return response.data.data
}

export async function createExpenseCategory(payload: CreateExpenseCategoryPayload) {
  const response = await api.post<ApiData<ExpenseCategory>>("/expense-categories", payload)
  return response.data.data
}
