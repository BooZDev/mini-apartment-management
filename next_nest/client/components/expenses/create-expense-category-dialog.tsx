"use client"

import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCreateExpenseCategory } from "@/hooks/use-expenses"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"

export function CreateExpenseCategoryDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("")
  const mutation = useCreateExpenseCategory()
  const submitting = useRef(false)
  const nameError = errorCode(mutation.error) === "CATEGORY_NAME_TAKEN"
    ? errorMessage(mutation.error, "Tên loại chi đã tồn tại")
    : fieldErrors(mutation.error).find(({ field }) => field === "name")?.message

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current || !name.trim()) return

    submitting.current = true
    try {
      await mutation.mutateAsync({ name: name.trim() })
      toast.success("Đã thêm loại chi")
      onClose()
    } catch {
      // Giữ tên đã nhập để người dùng sửa theo lỗi trả về.
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting.current) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thêm loại chi</DialogTitle>
          <DialogDescription>Loại chi mới có thể được chọn khi ghi nhận khoản chi.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {mutation.isError && !nameError && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(mutation.error, "Không thể thêm loại chi")}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="expense-category-name">Tên loại chi</Label>
            <Input id="expense-category-name" required maxLength={50} value={name}
              onChange={(event) => setName(event.target.value)} disabled={mutation.isPending}
              aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "expense-category-name-error" : undefined} />
            {nameError && <p id="expense-category-name-error" role="alert" className="text-sm text-destructive">{nameError}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>Hủy</Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending ? "Đang lưu…" : "Thêm loại chi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
