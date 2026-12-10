"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useRef, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { MonthInput } from "@/components/ui/month-input"
import { contractKeys } from "@/hooks/use-contracts"
import { invoiceKeys } from "@/hooks/use-invoices"
import { errorMessage, fieldErrors } from "@/lib/api"
import { updateContractServices } from "@/lib/api/contracts"
import { todayIsoDate } from "@/lib/format"
import type { Contract } from "@/lib/types/contracts"
import { ServicesPicker, toServiceInputs, type ServiceSelection } from "./services-picker"

/** Kỳ áp dụng mặc định: kỳ hiện tại, kéo vào trong thời gian hợp đồng. */
function defaultFromPeriod(contract: Contract) {
  const start = contract.startDate.slice(0, 7)
  const end = contract.endDate.slice(0, 7)
  const current = todayIsoDate().slice(0, 7)
  return current < start ? start : current > end ? end : current
}

/** CTR-05: Quản lý thay danh sách dịch vụ đăng ký từ một kỳ; kỳ đã phát hành giữ nguyên. */
export function UpdateServicesDialog({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [selection, setSelection] = useState<ServiceSelection>(() =>
    Object.fromEntries(contract.services.filter((s) => !s.toPeriod).map((s) => [s.chargeTypeId, String(s.quantity)])),
  )
  const [fromPeriod, setFromPeriod] = useState(() => defaultFromPeriod(contract))
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<{ services?: string; fromPeriod?: string; form?: string }>({})
  const formRef = useRef<HTMLFormElement>(null)

  // Đưa con trỏ về ô lỗi đầu tiên: ô số lượng đang chọn hoặc ô kỳ áp dụng
  function focusFirstError(next: { services?: string; fromPeriod?: string }) {
    const form = formRef.current
    if (!form) return
    const target = next.services
      ? form.querySelector<HTMLInputElement>("input[type=number]:not(:disabled)")
      : next.fromPeriod
        ? form.querySelector<HTMLElement>("#services-from-period")
        : null
    target?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const result = toServiceInputs(selection)
    if ("error" in result) {
      setErrors({ services: result.error })
      focusFirstError({ services: result.error })
      return
    }
    if (!fromPeriod) {
      setErrors({ fromPeriod: "Chọn kỳ bắt đầu áp dụng" })
      focusFirstError({ fromPeriod: "Chọn kỳ bắt đầu áp dụng" })
      return
    }
    setSaving(true)
    setErrors({})
    try {
      const updated = await updateContractServices(contract.id, { services: result.services, fromPeriod })
      queryClient.setQueryData(contractKeys.detail(contract.id), updated)
      void queryClient.invalidateQueries({ queryKey: contractKeys.all })
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
      toast.success("Đã cập nhật dịch vụ đăng ký")
      onClose()
    } catch (error) {
      const details = fieldErrors(error)
      const next = {
        fromPeriod: details.find(({ field }) => field === "fromPeriod")?.message,
        services: details.find(({ field }) => field.startsWith("services"))?.message,
        form: details.length ? undefined : errorMessage(error, "Không cập nhật được dịch vụ, vui lòng thử lại"),
      }
      setErrors(next)
      focusFirstError(next)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cập nhật dịch vụ đăng ký</DialogTitle>
          <DialogDescription>
            Phòng {contract.roomCode}. Danh sách mới thay danh sách cũ từ kỳ đã chọn; các kỳ đã phát hành hóa đơn giữ nguyên.
          </DialogDescription>
        </DialogHeader>
        <form ref={formRef} className="space-y-4" onSubmit={handleSubmit} noValidate>
          <ServicesPicker idPrefix="update-service" value={selection} onChange={setSelection} disabled={saving} error={errors.services} />
          <div className="space-y-2">
            <Label htmlFor="services-from-period">Áp dụng từ kỳ</Label>
            <MonthInput
              id="services-from-period"
              aria-label="Áp dụng từ kỳ"
              value={fromPeriod}
              onValueChange={setFromPeriod}
              disabled={saving}
              aria-invalid={Boolean(errors.fromPeriod)}
              aria-describedby={errors.fromPeriod ? "services-from-period-error" : undefined}
            />
            {errors.fromPeriod && <p id="services-from-period-error" className="text-sm text-destructive">{errors.fromPeriod}</p>}
          </div>
          {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Đóng</Button>
            <Button type="submit" disabled={saving}>{saving ? "Đang lưu…" : "Lưu dịch vụ"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
