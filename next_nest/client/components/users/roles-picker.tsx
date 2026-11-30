"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { ROLE_LABELS } from "@/lib/types/auth"
import { STAFF_ROLES, type StaffRole } from "@/lib/types/users"
import { cn } from "@/lib/utils"

const ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  SYSTEM_ADMIN: "Tạo tài khoản, gán vai trò, khóa và mở khóa tài khoản.",
  OWNER: "Thiết lập bảng giá các khoản thu, xem doanh thu.",
  MANAGER: "Quản lý phòng, hợp đồng, người ở và phát hành hóa đơn.",
  ACCOUNTANT: "Ghi nhận thanh toán, theo dõi công nợ và các khoản chi.",
}

/** Chọn một hoặc nhiều vai trò nhân viên (US-04). */
export function RolesPicker({
  idPrefix,
  value,
  onChange,
  invalid = false,
  disabled = false,
}: {
  idPrefix: string
  value: StaffRole[]
  onChange: (roles: StaffRole[]) => void
  invalid?: boolean
  disabled?: boolean
}) {
  const toggle = (role: StaffRole, checked: boolean) => {
    const next = checked ? [...value, role] : value.filter((r) => r !== role)
    // Giữ thứ tự cố định để so sánh và hiển thị ổn định
    onChange(STAFF_ROLES.filter((r) => next.includes(r)))
  }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      {STAFF_ROLES.map((role) => {
        const id = `${idPrefix}-${role}`
        const checked = value.includes(role)
        return (
          <Label
            key={role}
            htmlFor={id}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border bg-card px-3.5 py-3 font-normal transition-colors hover:bg-muted/40",
              checked && "border-primary/40 bg-secondary/60",
              invalid && !checked && "border-destructive/50",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <Checkbox
              id={id}
              checked={checked}
              disabled={disabled}
              onCheckedChange={(state) => toggle(role, state === true)}
              className="mt-0.5"
            />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold">{ROLE_LABELS[role]}</p>
              <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
            </div>
          </Label>
        )
      })}
    </div>
  )
}
