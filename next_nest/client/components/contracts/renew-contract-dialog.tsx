"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateInput } from "@/components/ui/date-input"
import { Input } from "@/components/ui/input"
import { MoneyInput } from "@/components/ui/money-input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { contractKeys } from "@/hooks/use-contracts"
import { errorMessage, fieldErrors } from "@/lib/api"
import { renewContract } from "@/lib/api/contract-lifecycle"
import { formatVnDate, todayIsoDate } from "@/lib/format"
import type { Contract } from "@/lib/types/contracts"

export function RenewContractDialog({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const today = todayIsoDate()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const newEndDate = String(form.get("newEndDate"))
    if (newEndDate <= contract.endDate) {
      setErrors(["Ngày kết thúc mới phải sau ngày kết thúc hiện tại."])
      return
    }
    const rent = String(form.get("newMonthlyRent"))
    const cycle = String(form.get("newRentCycleMonths"))
    setSaving(true)
    setErrors([])
    try {
      const renewed = await renewContract(contract.id, {
        newEndDate,
        signedOn: String(form.get("signedOn")),
        addendumNumber: String(form.get("addendumNumber")).trim() || undefined,
        newMonthlyRent: rent ? Number(rent) : undefined,
        newRentCycleMonths: cycle ? Number(cycle) : undefined,
        note: String(form.get("note")).trim() || undefined,
      })
      queryClient.setQueryData(contractKeys.detail(contract.id), renewed)
      void queryClient.invalidateQueries({ queryKey: contractKeys.all })
      toast.success("Đã gia hạn hợp đồng")
      onClose()
    } catch (error) {
      const details = fieldErrors(error)
      setErrors(details.length ? details.map(({ message }) => message) : [errorMessage(error, "Không thể gia hạn hợp đồng")])
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gia hạn hợp đồng</DialogTitle>
          <DialogDescription>Phòng {contract.roomCode} · Ngày kết thúc hiện tại {formatVnDate(contract.endDate)}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit}>
          <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="newEndDate">Ngày kết thúc mới</Label>
              <DateInput id="newEndDate" name="newEndDate" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="renewSignedOn">Ngày ký phụ lục</Label>
              <DateInput id="renewSignedOn" name="signedOn" defaultValue={today} max={today} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addendumNumber">Số phụ lục</Label>
              <Input id="addendumNumber" name="addendumNumber" maxLength={50} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newMonthlyRent">Giá thuê mới (đồng/tháng)</Label>
              <MoneyInput id="newMonthlyRent" name="newMonthlyRent" min={1} max={1_000_000_000} />
            </div>
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Giá mới áp dụng từ ngày sau ngày kết thúc hiện tại. Để trống để giữ giá cũ.
            </p>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="newRentCycleMonths">Chu kỳ thu tiền phòng mới (tháng)</Label>
              <Input id="newRentCycleMonths" name="newRentCycleMonths" type="number" min={1} max={12} step={1} />
              <p className="text-sm text-muted-foreground">Áp dụng từ ngày sau ngày kết thúc cũ. Để trống để giữ chu kỳ đã thỏa thuận.</p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="renewNote">Ghi chú</Label>
              <Textarea id="renewNote" name="note" maxLength={500} />
            </div>
          </fieldset>
          {errors.length > 0 && <ul role="alert" className="space-y-1 text-sm text-destructive">{errors.map((message, index) => <li key={index}>{message}</li>)}</ul>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Đóng</Button>
            <Button disabled={saving}>{saving ? "Đang lưu…" : "Lưu gia hạn"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
