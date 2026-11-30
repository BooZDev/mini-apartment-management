"use client"

import { useState } from "react"
import { AlertCircle, Save } from "lucide-react"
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
import {
  useCreateChargePrice,
  useCreateChargeType,
  type CalculationMethod,
  type ChargeType,
  type MeterType,
} from "@/hooks/use-charge-types"
import { errorMessage } from "@/lib/api"

const METHOD_OPTIONS: { value: CalculationMethod; label: string }[] = [
  { value: "METER", label: "Theo chỉ số điện/nước" },
  { value: "PER_PERSON", label: "Theo người" },
  { value: "PER_ROOM", label: "Theo phòng" },
  { value: "PER_VEHICLE", label: "Theo xe" },
]

type ChargeTypeDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  chargeType: ChargeType | null
}

function todayForEffectiveFrom() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function ChargeTypeDialog({ open, onOpenChange, chargeType }: ChargeTypeDialogProps) {
  const [name, setName] = useState("")
  const [calculationMethod, setCalculationMethod] = useState<CalculationMethod>("PER_PERSON")
  const [meterType, setMeterType] = useState<MeterType>("ELECTRICITY")
  const [unitPrice, setUnitPrice] = useState("")
  const [effectiveFrom, setEffectiveFrom] = useState(todayForEffectiveFrom)
  const [serverError, setServerError] = useState<string | null>(null)
  const createMutation = useCreateChargeType()
  const priceMutation = useCreateChargePrice()
  const isAddingPrice = Boolean(chargeType)
  const isPending = isAddingPrice ? priceMutation.isPending : createMutation.isPending

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)

    const trimmedName = name.trim()
    if (!isAddingPrice && (trimmedName.length < 1 || trimmedName.length > 50)) {
      setServerError("Hãy nhập vào 1 tên khoản thu hợp lệ!")
      return
    }

    const amount = Number(unitPrice)
    if (
      unitPrice.trim() === "" ||
      !Number.isInteger(amount) ||
      amount < 0 ||
      amount > 1_000_000_000
    ) {
      setServerError("Hãy nhập vào số tiền hợp lệ!")
      return
    }

    if (!effectiveFrom) {
      setServerError("Hãy chọn ngày hiệu lực hợp lệ!")
      return
    }

    if (isAddingPrice && chargeType) {
      priceMutation.mutate(
        { chargeTypeId: chargeType.id, payload: { unitPrice: amount, effectiveFrom } },
        {
          onSuccess: () => {
            toast.success("Thêm đơn giá thành công!")
            onOpenChange(false)
          },
          onError: (error) => setServerError(errorMessage(error, "Không thể thêm đơn giá")),
        },
      )
      return
    }

    createMutation.mutate(
      {
        name: trimmedName,
        calculationMethod,
        ...(calculationMethod === "METER" ? { meterType } : {}),
        initialPrice: { unitPrice: amount, effectiveFrom },
      },
      {
        onSuccess: () => {
          toast.success("Thêm khoản thu thành công!")
          onOpenChange(false)
        },
        onError: (error) => setServerError(errorMessage(error, "Không thể thêm khoản thu")),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isAddingPrice ? "Thêm đơn giá mới" : "Thêm khoản thu"}</DialogTitle>
          <DialogDescription>
            {isAddingPrice
              ? `Đơn giá mới cho ${chargeType?.name}; các hóa đơn đã phát hành được giữ nguyên.`
              : "Đơn giá sẽ có hiệu lực từ ngày đã chọn."}
          </DialogDescription>
        </DialogHeader>

        {serverError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{serverError}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          {!isAddingPrice && (
            <>
              <div className="space-y-2">
                <Label htmlFor="charge-name">Tên khoản thu</Label>
                <Input
                  id="charge-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={50}
                  required
                />
                <p className="text-xs text-muted-foreground">Từ 1 đến 50 ký tự.</p>
              </div>

              <div className="space-y-2">
                <Label>Cách tính</Label>
                <Select
                  value={calculationMethod}
                  onValueChange={(value) => setCalculationMethod(value as CalculationMethod)}
                >
                  <SelectTrigger className="w-full">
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
              </div>

              {calculationMethod === "METER" && (
                <div className="space-y-2">
                  <Label>Loại công tơ</Label>
                  <Select value={meterType} onValueChange={(value) => setMeterType(value as MeterType)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ELECTRICITY">Điện (kWh)</SelectItem>
                      <SelectItem value="WATER">Nước (m³)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="unit-price">Đơn giá (đồng)</Label>
            <Input
              id="unit-price"
              type="number"
              inputMode="numeric"
              min={0}
              max={1_000_000_000}
              step={1}
              value={unitPrice}
              onChange={(event) => setUnitPrice(event.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">Số nguyên từ 0 đến 1.000.000.000 đồng.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="effective-from">Ngày hiệu lực</Label>
            <Input
              id="effective-from"
              type="date"
              value={effectiveFrom}
              onChange={(event) => setEffectiveFrom(event.target.value)}
              required
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={isPending}>
              <Save className="mr-1.5 size-4" />
              {isPending ? "Đang lưu..." : isAddingPrice ? "Thêm đơn giá" : "Thêm khoản thu"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
