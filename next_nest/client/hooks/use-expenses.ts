"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createExpense, createExpenseCategory, getExpenseCategories, getExpenses } from "@/lib/api/expenses"
import type { ExpenseQuery } from "@/lib/types/expenses"

const expenseKeys = {
  lists: ["expenses", "list"] as const,
  list: (userId: string, params: ExpenseQuery) => [...expenseKeys.lists, userId, params] as const,
  categories: ["expenses", "categories"] as const,
}

export function useExpenses(userId: string, params: ExpenseQuery, enabled = true) {
  return useQuery({
    queryKey: expenseKeys.list(userId, params),
    queryFn: ({ signal }) => getExpenses(params, signal),
    enabled,
  })
}

export function useExpenseCategories(userId: string) {
  return useQuery({
    queryKey: [...expenseKeys.categories, userId],
    queryFn: ({ signal }) => getExpenseCategories(signal),
  })
}

export function useCreateExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createExpense,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: expenseKeys.lists }),
  })
}

export function useCreateExpenseCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createExpenseCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: expenseKeys.categories }),
  })
}
