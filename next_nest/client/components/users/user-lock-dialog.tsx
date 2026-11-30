"use client"

import { AlertCircle, Info, Lock, LockOpen } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useSetUserLocked } from "@/hooks/use-users"
import { errorMessage, fieldErrors } from "@/lib/api"
import type { User } from "@/lib/types/users"
import { LOCK_REASON_MAX } from "@/lib/validations/user.schema"

/** USR-06 khóa, USR-07 mở khóa tài khoản; lý do không bắt buộc, được ghi nhật ký. */
export function UserLockDialog({ user, onOpenChange }: { user: User | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      {user && <UserLockContent key={user.id} user={user} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function UserLockContent({ user, onClose }: { user: User; onClose: () => void }) {
  const locking = user.status !== "LOCKED"
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const mutation = useSetUserLocked()

  const submit = () => {
    if (reason.trim().length > LOCK_REASON_MAX) {
      setError(`Lý do tối đa ${LOCK_REASON_MAX} ký tự`)
      return
    }
    setError(null)
    mutation.mutate(
      { userId: user.id, locked: locking, payload: { reason: reason.trim() || null } },
      {
        onSuccess: () => {
          toast.success(locking ? `Đã khóa tài khoản ${user.username}` : `Đã mở khóa tài khoản ${user.username}`)
          onClose()
        },
        // CANNOT_LOCK_SELF, LAST_SYSTEM_ADMIN, TENANT_ACCESS_EXPIRED: API đã có thông báo tiếng Việt
        onError: (err) => setError(fieldErrors(err)[0]?.message ?? errorMessage(err, "Không thực hiện được")),
      },
    )
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">
          {locking ? "Khóa tài khoản" : "Mở khóa tài khoản"} {user.username}
        </DialogTitle>
        <DialogDescription>
          {locking
            ? `${user.fullName} sẽ không đăng nhập được nữa cho đến khi được mở khóa.`
            : `${user.fullName} sẽ đăng nhập lại được bằng mật khẩu hiện có.`}
        </DialogDescription>
      </DialogHeader>

      {locking && (
        <Alert>
          <Info className="size-4" />
          <AlertDescription>Mọi phiên đang đăng nhập của tài khoản này sẽ hết hiệu lực ngay lập tức.</AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="lock-reason">Lý do (không bắt buộc)</Label>
        <Textarea
          id="lock-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={LOCK_REASON_MAX}
          placeholder={locking ? "Ví dụ: Nhân viên nghỉ việc" : "Ví dụ: Nhân viên đi làm lại"}
          disabled={mutation.isPending}
        />
        <p className="text-right text-xs text-muted-foreground">
          {reason.length}/{LOCK_REASON_MAX}
        </p>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Hủy
        </Button>
        <Button
          type="button"
          variant={locking ? "destructive" : "default"}
          onClick={submit}
          disabled={mutation.isPending}
        >
          {locking ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
          {mutation.isPending ? "Đang lưu..." : locking ? "Khóa tài khoản" : "Mở khóa"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
