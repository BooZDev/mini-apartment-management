"use client"

import { AlertCircle } from "lucide-react"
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
import { useReplaceUserRoles } from "@/hooks/use-users"
import { errorMessage } from "@/lib/api"
import { STAFF_ROLES, type StaffRole, type User } from "@/lib/types/users"
import { RolesPicker } from "./roles-picker"

/** USR-05: gán lại vai trò, danh sách gửi lên thay thế toàn bộ vai trò hiện có. */
export function UserRolesDialog({
  user,
  onOpenChange,
}: {
  user: User | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      {user && <UserRolesContent key={user.id} user={user} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function UserRolesContent({ user, onClose }: { user: User; onClose: () => void }) {
  const initialRoles = STAFF_ROLES.filter((role) => user.roles.includes(role))
  const [roles, setRoles] = useState<StaffRole[]>(initialRoles)
  const [error, setError] = useState<string | null>(null)
  const mutation = useReplaceUserRoles()

  const unchanged = roles.length === initialRoles.length && roles.every((r, i) => r === initialRoles[i])

  const submit = () => {
    if (roles.length === 0) {
      setError("Cần ít nhất một vai trò")
      return
    }
    if (unchanged) {
      toast.info("Không có thay đổi nào để lưu")
      onClose()
      return
    }
    setError(null)
    mutation.mutate(
      { userId: user.id, payload: { roles } },
      {
        onSuccess: () => {
          toast.success("Cập nhật vai trò thành công!")
          onClose()
        },
        // Ví dụ LAST_SYSTEM_ADMIN, TENANT_ACCOUNT_NOT_EDITABLE: API đã có thông báo tiếng Việt
        onError: (err) => setError(errorMessage(err, "Không thể cập nhật vai trò")),
      },
    )
  }

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Gán vai trò cho {user.username}</DialogTitle>
        <DialogDescription>
          {user.fullName}. Danh sách chọn bên dưới thay thế toàn bộ vai trò hiện có và có hiệu lực từ yêu cầu kế tiếp
          của người này.
        </DialogDescription>
      </DialogHeader>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <RolesPicker
        idPrefix="edit-role"
        value={roles}
        onChange={(next) => {
          setRoles(next)
          setError(null)
        }}
        disabled={mutation.isPending}
      />

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Hủy
        </Button>
        <Button type="button" onClick={submit} disabled={mutation.isPending}>
          {mutation.isPending ? "Đang lưu..." : "Lưu vai trò"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
