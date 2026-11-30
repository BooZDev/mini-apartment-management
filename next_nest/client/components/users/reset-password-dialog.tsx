"use client"

import { KeyRound } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useResetUserPassword } from "@/hooks/use-users"
import { errorMessage } from "@/lib/api"
import { TempPasswordDialog, type TempPasswordInfo } from "./temp-password-dialog"

/** Tài khoản cần đặt lại mật khẩu. */
export type ResetPasswordTarget = {
  userId: string
  /** Tên hiển thị, ví dụ "quanly02 (Lê Văn Bình)" hoặc "người thuê Nguyễn Văn An, phòng P101". */
  accountLabel: string
}

/**
 * US-05 (USR-08): xác nhận rồi đặt lại mật khẩu, hiện mật khẩu tạm một lần.
 * Quản lý chỉ đặt lại được cho người thuê; Quản trị hệ thống đặt lại được mọi tài khoản trừ chính mình.
 */
export function ResetPasswordDialog({
  target,
  onClose,
}: {
  target: ResetPasswordTarget | null
  onClose: () => void
}) {
  const mutation = useResetUserPassword()
  const [result, setResult] = useState<TempPasswordInfo | null>(null)

  const confirm = () => {
    if (!target) return
    mutation.mutate(target.userId, {
      onSuccess: ({ temporaryPassword }) => {
        setResult({ kind: "reset", accountLabel: target.accountLabel, temporaryPassword })
        onClose()
      },
      onError: (err) => toast.error(errorMessage(err, "Không đặt lại được mật khẩu")),
    })
  }

  return (
    <>
      <AlertDialog open={Boolean(target)} onOpenChange={(open) => !open && !mutation.isPending && onClose()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Đặt lại mật khẩu?</AlertDialogTitle>
            <AlertDialogDescription>
              Cấp mật khẩu tạm mới cho <strong className="text-foreground">{target?.accountLabel}</strong>. Mật khẩu cũ
              hết hiệu lực, mọi phiên đang đăng nhập của tài khoản bị đăng xuất và người dùng phải đổi mật khẩu ở lần
              đăng nhập kế tiếp.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutation.isPending}>Hủy</AlertDialogCancel>
            {/* Nút thường để hộp không tự đóng trước khi có kết quả */}
            <Button type="button" onClick={confirm} disabled={mutation.isPending}>
              <KeyRound className="size-4" />
              {mutation.isPending ? "Đang đặt lại..." : "Đặt lại mật khẩu"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <TempPasswordDialog result={result} onClose={() => setResult(null)} />
    </>
  )
}
