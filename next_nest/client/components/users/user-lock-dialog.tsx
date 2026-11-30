"use client"

import { AlertCircle, Info } from "lucide-react"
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
import { useLockUser, useUnlockUser } from "@/hooks/use-users"
import { errorMessage } from "@/lib/api"
import type { User } from "@/lib/types/users"
import { LOCK_REASON_MAX } from "@/lib/validations/user.schema"

export type LockTarget = { user: User; mode: "lock" | "unlock" }

/** USR-06 (khóa) và USR-07 (mở khóa): cùng một form lý do không bắt buộc. */
export function UserLockDialog({
  target,
  onOpenChange,
}: {
  target: LockTarget | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      {target && (
        <UserLockContent
          key={`${target.user.id}-${target.mode}`}
          target={target}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function UserLockContent({ target, onClose }: { target: LockTarget; onClose: () => void }) {
  const { user, mode } = target
  const isLock = mode === "lock"
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const lockMutation = useLockUser()
  const unlockMutation = useUnlockUser()
  const mutation = isLock ? lockMutation : unlockMutation

  const submit = () => {
    const trimmed = reason.trim()
    if (trimmed.length > LOCK_REASON_MAX) {
      setError(`Lý do tối đa ${LOCK_REASON_MAX} ký tự`)
      return
    }
    setError(null)
    mutation.mutate(
      { userId: user.id, payload: { reason: trimmed || null } },
      {
        onSuccess: () => {
          toast.success(isLock ? "Khóa tài khoản thành công!" : "Mở khóa tài khoản thành công!")
          onClose()
        },
        // CANNOT_LOCK_SELF, LAST_SYSTEM_ADMIN, TENANT_ACCESS_EXPIRED: API đã có thông báo tiếng Việt
        onError: (err) => setError(errorMessage(err, isLock ? "Không thể khóa tài khoản" : "Không thể mở khóa tài khoản")),
      },
    )
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">
          {isLock ? "Khóa tài khoản" : "Mở khóa tài khoản"} {user.username}
        </DialogTitle>
        <DialogDescription>
          {isLock
            ? `${user.fullName} sẽ không đăng nhập được nữa cho đến khi được mở khóa.`
            : `${user.fullName} sẽ đăng nhập được trở lại.`}
        </DialogDescription>
      </DialogHeader>

      {isLock && (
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
          placeholder={isLock ? "VD: Nhân viên nghỉ việc" : "VD: Nhân viên quay lại làm việc"}
          disabled={mutation.isPending}
        />
        <p className="text-right text-[11px] text-muted-foreground">
          {reason.length}/{LOCK_REASON_MAX}
        </p>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          Hủy
        </Button>
        <Button
          type="button"
          variant={isLock ? "destructive" : "default"}
          onClick={submit}
          disabled={mutation.isPending}
        >
          {mutation.isPending ? "Đang xử lý..." : isLock ? "Khóa tài khoản" : "Mở khóa"}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
