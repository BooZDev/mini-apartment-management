"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { useChargeTypes, type ChargeType } from "@/hooks/use-charge-types"
import { errorMessage } from "@/lib/api"
import { formatVnd } from "@/lib/format"
import type { ContractServiceInput } from "@/lib/types/contracts"

/** Dịch vụ đang chọn: mã khoản thu và số lượng đang gõ (chuỗi để gõ dở vẫn giữ). */
export type ServiceSelection = Record<string, string>

const MAX_QUANTITY = 1000

/** Khoản thu đăng ký được: không bắt buộc, đang áp dụng, không phải tiền phòng (CTR-02). */
export function isOptionalService(chargeType: ChargeType) {
  return !chargeType.isMandatory && chargeType.isActive && chargeType.calculationMethod !== "CONTRACT_RENT"
}

/** Kiểm số lượng; hợp lệ thì trả danh sách gửi lên máy chủ, sai thì trả thông báo lỗi. */
export function toServiceInputs(selection: ServiceSelection): { services: ContractServiceInput[] } | { error: string } {
  const services: ContractServiceInput[] = []
  for (const [chargeTypeId, text] of Object.entries(selection)) {
    const quantity = Number(text.trim())
    if (!/^\d+$/.test(text.trim()) || quantity < 1 || quantity > MAX_QUANTITY) {
      return { error: `Số lượng dịch vụ phải là số nguyên từ 1 đến ${MAX_QUANTITY.toLocaleString("vi-VN")}` }
    }
    services.push({ chargeTypeId, quantity })
  }
  return { services }
}

export function ServicesPicker({
  idPrefix,
  value,
  onChange,
  disabled = false,
  error,
}: {
  idPrefix: string
  value: ServiceSelection
  onChange: (next: ServiceSelection) => void
  disabled?: boolean
  error?: string
}) {
  const chargeTypesQuery = useChargeTypes(true)
  const options = (chargeTypesQuery.data ?? []).filter(isOptionalService)

  if (chargeTypesQuery.isPending) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner className="size-4" /> Đang tải danh sách dịch vụ…
      </p>
    )
  }

  if (chargeTypesQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>{errorMessage(chargeTypesQuery.error, "Không tải được danh sách dịch vụ")}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void chargeTypesQuery.refetch()}>
            Thử lại
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (options.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Chưa có khoản thu tùy chọn nào đang áp dụng. Chủ nhà thêm khoản thu không bắt buộc ở màn hình Bảng giá khoản thu.
      </p>
    )
  }

  function toggle(chargeTypeId: string, checked: boolean) {
    const next = { ...value }
    if (checked) next[chargeTypeId] = value[chargeTypeId] ?? "1"
    else delete next[chargeTypeId]
    onChange(next)
  }

  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-md border">
        {options.map((chargeType) => {
          const id = `${idPrefix}-${chargeType.id}`
          const checked = chargeType.id in value
          const price = chargeType.currentPrice
            ? `${formatVnd(chargeType.currentPrice.unitPrice)} / ${chargeType.unit}`
            : "Chưa có đơn giá hiệu lực"
          return (
            <li key={chargeType.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              {/* Ô chọn nằm trong nhãn để cả dòng chữ bấm được, không có khoảng trống không bấm */}
              <Label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 font-normal">
                <Checkbox
                  id={id}
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(state) => toggle(chargeType.id, state === true)}
                />
                <span className="min-w-0">
                  <span className="block font-medium break-words">{chargeType.name}</span>
                  <span className="block text-xs text-muted-foreground">{price}</span>
                </span>
              </Label>
              <Input
                type="number"
                name={`${idPrefix}-quantity-${chargeType.id}`}
                autoComplete="off"
                inputMode="numeric"
                min={1}
                max={MAX_QUANTITY}
                step={1}
                aria-label={`Số lượng ${chargeType.name}`}
                className="h-9 w-20 shrink-0 tabular-nums"
                disabled={disabled || !checked}
                value={checked ? value[chargeType.id] : ""}
                onChange={(event) => onChange({ ...value, [chargeType.id]: event.target.value })}
              />
            </li>
          )
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
