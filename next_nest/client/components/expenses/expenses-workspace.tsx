"use client"

import { useState, type FormEvent } from "react"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DateInput } from "@/components/ui/date-input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useExpenseCategories, useExpenses } from "@/hooks/use-expenses"
import { errorMessage, fieldErrors } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import type { User } from "@/lib/types/auth"
import type { ExpenseFilters } from "@/lib/types/expenses"
import { CreateExpenseCategoryDialog } from "./create-expense-category-dialog"
import { CreateExpenseDialog } from "./create-expense-dialog"

const BREADCRUMBS = [{ label: "Quản lý vận hành" }, { label: "Khoản chi" }]
const PAGE_SIZE = 20
const ALL_CATEGORIES = "all"

export function ExpensesWorkspace() {
  return (
    <AuthGate
      breadcrumbs={BREADCRUMBS}
      allow={({ roles }) => roles.includes("OWNER") || roles.includes("ACCOUNTANT")}
    >
      {(user) => <ExpensesContent key={user.id} user={user} />}
    </AuthGate>
  )
}

function ExpensesContent({ user }: { user: User }) {
  const [draft, setDraft] = useState<ExpenseFilters>({})
  const [filters, setFilters] = useState<ExpenseFilters>({})
  const [page, setPage] = useState(1)
  const [dialog, setDialog] = useState<"expense" | "category" | null>(null)
  const categoriesQuery = useExpenseCategories(user.id)
  const expensesQuery = useExpenses(user.id, { ...filters, page, pageSize: PAGE_SIZE })
  const categories = categoriesQuery.data ?? []
  const activeCategories = categories.filter(({ isActive }) => isActive)
  const canCreateExpense = user.roles.includes("ACCOUNTANT")
  const canCreateCategory = user.roles.includes("OWNER")
  const expenses = expensesQuery.data?.data ?? []
  const meta = expensesQuery.data?.meta
  const hasFilters = Object.values(filters).some(Boolean)
  const expenseError = fieldErrors(expensesQuery.error).map(({ message }) => message).join(". ")

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters(draft)
    setPage(1)
  }

  function clearFilters() {
    setDraft({})
    setFilters({})
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Khoản chi</h1>
        <div className="flex flex-wrap gap-2">
          {canCreateCategory && (
            <Button variant="outline" onClick={() => setDialog("category")}>
              <Plus className="size-4" />
              Thêm loại chi
            </Button>
          )}
          {canCreateExpense && (
            <Button disabled={activeCategories.length === 0} onClick={() => setDialog("expense")}>
              <Plus className="size-4" />
              Ghi nhận khoản chi
            </Button>
          )}
        </div>
      </div>

      {categoriesQuery.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {errorMessage(categoriesQuery.error, "Không thể tải danh mục loại chi")}
            <Button variant="outline" size="sm" onClick={() => void categoriesQuery.refetch()}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      )}
      {canCreateExpense && categoriesQuery.isSuccess && activeCategories.length === 0 && (
        <Alert>
          <AlertDescription>Chưa có loại chi đang hoạt động. Chủ nhà có thể thêm loại chi để kế toán ghi nhận khoản chi.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-4 pt-6">
          <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label htmlFor="expenses-from-date">Từ ngày</Label>
              <DateInput id="expenses-from-date" className="w-40" value={draft.fromDate ?? ""}
                onValueChange={(value) => setDraft((current) => ({ ...current, fromDate: value || undefined }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expenses-to-date">Đến ngày</Label>
              <DateInput id="expenses-to-date" className="w-40" value={draft.toDate ?? ""} min={draft.fromDate}
                onValueChange={(value) => setDraft((current) => ({ ...current, toDate: value || undefined }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expenses-filter-category">Loại chi</Label>
              <Select value={draft.categoryId ?? ALL_CATEGORIES} disabled={categoriesQuery.isPending || categoriesQuery.isError}
                onValueChange={(value) => setDraft({ ...draft, categoryId: value === ALL_CATEGORIES ? undefined : value })}>
                <SelectTrigger id="expenses-filter-category" className="min-w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_CATEGORIES}>Tất cả loại chi</SelectItem>
                  {categories.map(({ id, name, isActive }) => (
                    <SelectItem key={id} value={id}>{name}{isActive ? "" : " (ngừng hoạt động)"}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit">Lọc</Button>
            <Button type="button" variant="ghost" onClick={clearFilters}>Xóa bộ lọc</Button>
          </form>

          {expensesQuery.isPending ? (
            <div className="space-y-3" role="status" aria-label="Đang tải khoản chi">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : expensesQuery.isError ? (
            <Alert variant="destructive">
              <AlertDescription className="flex flex-wrap items-center gap-2">
                {expenseError || errorMessage(expensesQuery.error, "Không thể tải danh sách khoản chi")}
                <Button variant="outline" size="sm" onClick={() => void expensesQuery.refetch()}>Thử lại</Button>
              </AlertDescription>
            </Alert>
          ) : expenses.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {hasFilters ? "Không có khoản chi phù hợp với bộ lọc." : "Chưa có khoản chi nào."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày chi</TableHead>
                  <TableHead>Loại chi</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead>Mô tả</TableHead>
                  <TableHead>Người ghi</TableHead>
                  <TableHead>Thời điểm ghi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell>{formatVnDate(expense.spentOn)}</TableCell>
                    <TableCell className="font-medium">{expense.categoryName}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{formatVnd(expense.amount)}</TableCell>
                    <TableCell className="max-w-sm whitespace-pre-wrap wrap-anywhere">{expense.description ?? EMPTY}</TableCell>
                    <TableCell>{expense.recordedBy.fullName}</TableCell>
                    <TableCell>{formatVnDateTime(expense.recordedAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {(page > 1 || (meta?.totalPages ?? 0) > 1) && (
            <nav aria-label="Phân trang khoản chi" className="flex flex-wrap items-center justify-end gap-2 text-sm">
              <span>Trang {page}{meta && meta.totalPages > 0 ? ` / ${meta.totalPages}` : ""}</span>
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft className="size-4" /> Trước
              </Button>
              <Button variant="outline" size="sm" disabled={!meta || page >= meta.totalPages} onClick={() => setPage(page + 1)}>
                Sau <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </CardContent>
      </Card>

      {dialog === "expense" && canCreateExpense && (
        <CreateExpenseDialog categories={activeCategories} onClose={() => setDialog(null)} />
      )}
      {dialog === "category" && canCreateCategory && <CreateExpenseCategoryDialog onClose={() => setDialog(null)} />}
    </div>
  )
}
