"use client"

import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useCreateExpense } from "@/hooks/use-expenses"
import { errorMessage, fieldErrors } from "@/lib/api"
import { todayIsoDate } from "@/lib/format"
import { MAX_EXPENSE_AMOUNT, type ExpenseCategory } from "@/lib/types/expenses"

export function CreateExpenseDialog({
  categories,
  onClose,
}: {
  categories: ExpenseCategory[]
  onClose: () => void
}) {
  const [spentOn, setSpentOn] = useState(todayIsoDate)
  const [categoryId, setCategoryId] = useState("")
  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const mutation = useCreateExpense()
  const submitting = useRef(false)
  const errors = Object.fromEntries(fieldErrors(mutation.error).map(({ field, message }) => [field, message]))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || !categoryId) return

    submitting.current = true
    try {
      await mutation.mutateAsync({
        spentOn,
        categoryId,
        amount: Number(amount),
        description: description.trim() || null,
      })
      toast.success("Đã ghi nhận khoản chi")
      onClose()
    } catch {
      // Giữ dữ liệu đã nhập để người dùng sửa theo lỗi trả về.
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting.current) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ghi nhận khoản chi</DialogTitle>
          <DialogDescription>Nhập ngày chi, loại chi và số tiền đã chi.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {mutation.isError && Object.keys(errors).length === 0 && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(mutation.error, "Không thể ghi nhận khoản chi")}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="expense-spent-on">Ngày chi</Label>
            <Input id="expense-spent-on" type="date" required max={todayIsoDate()} value={spentOn}
              onChange={(event) => setSpentOn(event.target.value)} disabled={mutation.isPending}
              aria-invalid={Boolean(errors.spentOn)} aria-describedby={errors.spentOn ? "expense-date-error" : undefined} />
            {errors.spentOn && <p id="expense-date-error" role="alert" className="text-sm text-destructive">{errors.spentOn}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="expense-category">Loại chi</Label>
            <Select required value={categoryId} onValueChange={setCategoryId} disabled={mutation.isPending}>
              <SelectTrigger id="expense-category" className="w-full" aria-invalid={Boolean(errors.categoryId)}
                aria-describedby={errors.categoryId ? "expense-category-error" : undefined}>
                <SelectValue placeholder="Chọn loại chi" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            {errors.categoryId && <p id="expense-category-error" role="alert" className="text-sm text-destructive">{errors.categoryId}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="expense-amount">Số tiền (đồng)</Label>
            <Input id="expense-amount" type="number" required min={1} max={MAX_EXPENSE_AMOUNT} step={1} value={amount}
              onChange={(event) => setAmount(event.target.value)} disabled={mutation.isPending}
              aria-invalid={Boolean(errors.amount)} aria-describedby={errors.amount ? "expense-amount-error" : undefined} />
            {errors.amount && <p id="expense-amount-error" role="alert" className="text-sm text-destructive">{errors.amount}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="expense-description">Mô tả (không bắt buộc)</Label>
            <textarea id="expense-description" maxLength={500} rows={3} value={description}
              onChange={(event) => setDescription(event.target.value)} disabled={mutation.isPending}
              aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "expense-description-error" : undefined}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-ring disabled:opacity-50" />
            {errors.description && <p id="expense-description-error" role="alert" className="text-sm text-destructive">{errors.description}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>Hủy</Button>
            <Button type="submit" disabled={mutation.isPending || !categoryId}>
              {mutation.isPending ? "Đang lưu…" : "Ghi nhận khoản chi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
