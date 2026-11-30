"use client"

import { AlertCircle, Save } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  useUpdateChargeType,
  type CalculationMethod,
  type ChargeType,
  type MeterType,
  type UpdateChargeTypePayload,
} from "@/hooks/use-charge-types"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"

const METHOD_OPTIONS: { value: CalculationMethod; label: string }[] = [
  { value: "METER", label: "Theo chỉ số điện/nước" },
  { value: "PER_PERSON", label: "Theo người" },
  { value: "PER_ROOM", label: "Theo phòng" },
  { value: "PER_VEHICLE", label: "Theo xe" },
]

/** Sửa khoản thu: tên, đơn vị, phạm vi áp dụng; cách tính chỉ đổi được khi chưa dùng trong hóa đơn. */
export function ChargeTypeEditDialog({
  chargeType,
  onOpenChange,
}: {
  chargeType: ChargeType | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(chargeType)} onOpenChange={onOpenChange}>
      {chargeType && (
        <ChargeTypeEditContent key={chargeType.id} chargeType={chargeType} onClose={() => onOpenChange(false)} />
      )}
    </Dialog>
  )
}

function ChargeTypeEditContent({ chargeType, onClose }: { chargeType: ChargeType; onClose: () => void }) {
  const initialMethod = chargeType.calculationMethod as CalculationMethod
  const [name, setName] = useState(chargeType.name)
  const [unit, setUnit] = useState(chargeType.unit)
  const [isMandatory, setIsMandatory] = useState(chargeType.isMandatory)
  const [method, setMethod] = useState<CalculationMethod>(initialMethod)
  const [meterType, setMeterType] = useState<MeterType>(chargeType.meterType ?? "ELECTRICITY")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const mutation = useUpdateChargeType()

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)
    const nextErrors: Record<string, string> = {}
    const trimmedName = name.trim()
    const trimmedUnit = unit.trim()
    if (trimmedName.length < 1 || trimmedName.length > 50) nextErrors.name = "Hãy nhập vào 1 tên khoản thu hợp lệ!"
    if (trimmedUnit.length < 1 || trimmedUnit.length > 20) nextErrors.unit = "Đơn vị từ 1 đến 20 ký tự"
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const payload: UpdateChargeTypePayload = {}
    if (trimmedName !== chargeType.name) payload.name = trimmedName
    if (trimmedUnit !== chargeType.unit) payload.unit = trimmedUnit
    if (isMandatory !== chargeType.isMandatory) payload.isMandatory = isMandatory
    const nextMeter = method === "METER" ? meterType : null
    if (method !== initialMethod || nextMeter !== chargeType.meterType) {
      payload.calculationMethod = method
      payload.meterType = nextMeter
    }
    if (Object.keys(payload).length === 0) {
      toast.info("Không có thay đổi nào để lưu")
      onClose()
      return
    }

    mutation.mutate(
      { chargeTypeId: chargeType.id, payload },
      {
        onSuccess: () => {
          toast.success("Cập nhật khoản thu thành công!")
          onClose()
        },
        onError: (err) => {
          const fields = Object.fromEntries(fieldErrors(err).map((d) => [d.field, d.message]))
          if (errorCode(err) === "CHARGE_NAME_TAKEN") fields.name = errorMessage(err)
          setErrors(fields)
          // CHARGE_TYPE_IN_USE, METER_TYPE_IN_USE: API đã có thông báo tiếng Việt
          if (Object.keys(fields).length === 0) setServerError(errorMessage(err, "Không cập nhật được khoản thu"))
        },
      },
    )
  }

  const fieldError = (key: string) => errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Sửa khoản thu</DialogTitle>
        <DialogDescription>
          Thay đổi áp dụng cho các kỳ lập hóa đơn sau; hóa đơn đã phát hành giữ nguyên.
        </DialogDescription>
      </DialogHeader>

      {serverError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <form id="charge-type-edit-form" onSubmit={submit} noValidate>
        <fieldset disabled={mutation.isPending} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="edit-charge-name">Tên khoản thu</Label>
            <Input
              id="edit-charge-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              aria-invalid={Boolean(errors.name)}
            />
            {fieldError("name")}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-charge-method">Cách tính</Label>
              <Select value={method} onValueChange={(value) => setMethod(value as CalculationMethod)}>
                <SelectTrigger id="edit-charge-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {METHOD_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError("calculationMethod")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-charge-unit">Đơn vị</Label>
              <Input
                id="edit-charge-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                maxLength={20}
                aria-invalid={Boolean(errors.unit)}
              />
              {fieldError("unit")}
            </div>
          </div>

          {method === "METER" && (
            <div className="space-y-2">
              <Label htmlFor="edit-charge-meter">Loại công tơ</Label>
              <Select value={meterType} onValueChange={(value) => setMeterType(value as MeterType)}>
                <SelectTrigger id="edit-charge-meter" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ELECTRICITY">Điện (kWh)</SelectItem>
                  <SelectItem value="WATER">Nước (m³)</SelectItem>
                </SelectContent>
              </Select>
              {fieldError("meterType")}
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Cách tính và loại công tơ chỉ đổi được khi khoản thu chưa có trong hóa đơn nào.
          </p>

          <div className="flex items-start justify-between gap-4 rounded-xl border p-3.5">
            <div>
              <Label htmlFor="edit-charge-mandatory">Áp dụng cho mọi hợp đồng</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Tắt nếu chỉ tính cho hợp đồng có đăng ký dịch vụ này (ví dụ gửi xe, internet).
              </p>
            </div>
            <Switch id="edit-charge-mandatory" checked={isMandatory} onCheckedChange={setIsMandatory} />
          </div>
        </fieldset>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Hủy
        </Button>
        <Button type="submit" form="charge-type-edit-form" disabled={mutation.isPending}>
          <Save className="size-4" />
          {mutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
