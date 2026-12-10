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
import { billingKeys } from "@/hooks/use-billing"
import { contractKeys } from "@/hooks/use-contracts"
import { invoiceKeys } from "@/hooks/use-invoices"
import { occupantKeys } from "@/hooks/use-occupants"
import { paymentKeys } from "@/hooks/use-payments"
import { roomKeys } from "@/hooks/use-rooms"
import { errorMessage, fieldErrors } from "@/lib/api"
import { endContract, previewSettlement, type SettlementInput, type SettlementPreview } from "@/lib/api/contract-lifecycle"
import { formatVnDate, todayIsoDate } from "@/lib/format"
import { METER_LABELS, METER_UNITS, type Contract, type MeterType } from "@/lib/types/contracts"
import { createIdempotencyKey } from "@/lib/types/payments"
import { SettlementSummary } from "./settlement-summary"

const meterTypes: MeterType[] = ["ELECTRICITY", "WATER"]

export function EndContractDialog({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const queryClient = useQueryClient()
  const today = todayIsoDate()
  const upcoming = contract.startDate > today
  const action = upcoming ? "Hủy hợp đồng" : "Kết thúc hợp đồng"
  const [endedOn, setEndedOn] = useState(today)
  const [charges, setCharges] = useState<number[]>([])
  const [nextCharge, setNextCharge] = useState(0)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [review, setReview] = useState<{
    preview: SettlementPreview
    payload: SettlementInput & { endNote?: string }
    key: string
  } | null>(null)

  function showError(error: unknown, fallback: string) {
    const details = fieldErrors(error)
    setErrors(details.length ? details.map(({ message }) => message) : [errorMessage(error, fallback)])
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const value = (name: string) => String(form.get(name) ?? "").trim()
    const extraCharges = charges.map((id) => ({
      description: value(`charge-${id}`),
      amount: Number(value(`amount-${id}`)),
    }))
    if (extraCharges.some(({ description }) => !description)) {
      setErrors(["Nhập nội dung cho từng khoản phát sinh."])
      return
    }
    const input: SettlementInput = {
      endedOn,
      dueDate: value("dueDate") || undefined,
      finalReadings: upcoming ? undefined : meterTypes.flatMap((meterType) => {
        const reading = value(meterType)
        return reading === "" ? [] : [{ meterType, reading: Number(reading) }]
      }),
      extraCharges,
      applyDeposit: form.has("applyDeposit"),
    }
    setErrors([])
    setPending(true)
    try {
      const preview = await previewSettlement(contract.id, input)
      setReview({ preview, payload: { ...input, endNote: value("endNote") || undefined }, key: createIdempotencyKey() })
    } catch (error) {
      showError(error, "Không thể xem trước thanh lý")
    } finally {
      setPending(false)
    }
  }

  async function confirmEnd() {
    if (!review) return
    setErrors([])
    setPending(true)
    try {
      const result = await endContract(contract.id, review.payload, review.key)
      queryClient.setQueryData(contractKeys.detail(contract.id), result.contract)
      for (const queryKey of [contractKeys.all, roomKeys.all, occupantKeys.all, invoiceKeys.all, billingKeys.all, paymentKeys.all]) {
        void queryClient.invalidateQueries({ queryKey })
      }
      toast.success(upcoming ? "Đã hủy hợp đồng" : "Đã kết thúc hợp đồng")
      onClose()
    } catch (error) {
      showError(error, "Không thể kết thúc hợp đồng")
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !pending) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{action}</DialogTitle>
          <DialogDescription>
            Phòng {contract.roomCode} · {upcoming ? "Hủy trước ngày vào ở" : "Chốt chỉ số và các khoản trả phòng"}
          </DialogDescription>
        </DialogHeader>
        <form id="contract-settlement-form" hidden={Boolean(review)} onSubmit={handlePreview}>
          <fieldset disabled={pending || Boolean(review)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="endedOn">{upcoming ? "Ngày hủy" : "Ngày kết thúc thực tế"}</Label>
                <DateInput id="endedOn" value={endedOn} onValueChange={setEndedOn}
                  min={upcoming ? today : contract.startDate} max={today} required readOnly={upcoming} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dueDate">Hạn thanh toán</Label>
                <DateInput id="dueDate" name="dueDate" min={endedOn || undefined} />
              </div>
              {!upcoming && meterTypes.map((type) => (
                <div key={type} className="space-y-2">
                  <Label htmlFor={type}>Chỉ số {METER_LABELS[type].toLowerCase()} cuối ({METER_UNITS[type]})</Label>
                  <Input id={type} name={type} type="number" min={0} step={1} />
                </div>
              ))}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-medium">Khoản phát sinh</h3>
                <Button type="button" variant="outline" size="sm" disabled={charges.length >= 20} onClick={() => {
                  setCharges([...charges, nextCharge])
                  setNextCharge(nextCharge + 1)
                }}>Thêm khoản phát sinh</Button>
              </div>
              {charges.map((id, index) => (
                <div key={id} className="grid grid-cols-[1fr_auto] items-end gap-2 sm:grid-cols-[2fr_1fr_auto]">
                  <div className="col-span-2 space-y-1 sm:col-span-1">
                    <Label htmlFor={`charge-${id}`}>Nội dung khoản {index + 1}</Label>
                    <Input id={`charge-${id}`} name={`charge-${id}`} maxLength={100} required />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`amount-${id}`}>Số tiền (đồng)</Label>
                    <MoneyInput id={`amount-${id}`} name={`amount-${id}`} min={1} max={1_000_000_000} required />
                  </div>
                  <Button type="button" variant="outline" aria-label={`Bỏ khoản ${index + 1}`} onClick={() => setCharges(charges.filter((charge) => charge !== id))}>Bỏ</Button>
                </div>
              ))}
            </div>
            <Label className="flex w-fit items-center gap-2">
              <input type="checkbox" name="applyDeposit" defaultChecked />
              Cấn trừ tiền cọc vào công nợ
            </Label>
            <div className="space-y-2">
              <Label htmlFor="endNote">Ghi chú kết thúc</Label>
              <Textarea id="endNote" name="endNote" maxLength={1000} />
            </div>
          </fieldset>
        </form>
        {review && (
          <>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt>{upcoming ? "Ngày hủy" : "Ngày kết thúc thực tế"}</dt>
              <dd>{formatVnDate(review.payload.endedOn)}</dd>
              <dt>Hạn thanh toán nếu có hóa đơn</dt>
              <dd>{formatVnDate(review.payload.dueDate ?? review.payload.endedOn)}</dd>
            </dl>
            <SettlementSummary preview={review.preview} />
            <p className="text-sm text-muted-foreground">Kiểm tra các khoản trên trước khi xác nhận. Số tiền được tính lại khi lưu.</p>
          </>
        )}
        {errors.length > 0 && <ul role="alert" className="space-y-1 text-sm text-destructive">{errors.map((message, index) => <li key={index}>{message}</li>)}</ul>}
        <DialogFooter>
          {review ? (
            <>
              <Button type="button" variant="outline" disabled={pending} onClick={() => { setReview(null); setErrors([]) }}>Sửa thông tin</Button>
              <Button type="button" variant="destructive" disabled={pending} onClick={confirmEnd}>{pending ? "Đang lưu…" : `Xác nhận ${action.toLowerCase()}`}</Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={pending} onClick={onClose}>Đóng</Button>
              <Button type="submit" form="contract-settlement-form" disabled={pending}>{pending ? "Đang tính…" : "Xem trước thanh lý"}</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
