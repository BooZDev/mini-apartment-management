"use client"

import { Check, Copy, Info } from "lucide-react"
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
import type { CreateUserResult } from "@/lib/types/users"

/** USR-02: mật khẩu tạm chỉ trả một lần, nên hiện riêng cho quản trị viên sao chép. */
export function TempPasswordDialog({
  result,
  onClose,
}: {
  result: CreateUserResult | null
  onClose: () => void
}) {
  return (
    <Dialog open={Boolean(result)} onOpenChange={(open) => !open && onClose()}>
      {result && <TempPasswordContent key={result.user.id} result={result} onClose={onClose} />}
    </Dialog>
  )
}

function TempPasswordContent({ result, onClose }: { result: CreateUserResult; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.temporaryPassword)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Không sao chép được, vui lòng chép tay mật khẩu")
    }
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Tạo tài khoản thành công</DialogTitle>
        <DialogDescription>
          Tài khoản <strong>{result.user.username}</strong> ({result.user.fullName}) đã được tạo. Gửi mật khẩu tạm
          dưới đây cho nhân viên.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/50 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Mật khẩu tạm</p>
            <p className="mt-1 font-mono text-base font-semibold tracking-wide break-all select-all">
              {result.temporaryPassword}
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0">
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copied ? "Đã chép" : "Sao chép"}
          </Button>
        </div>

        <Alert>
          <Info className="size-4" />
          <AlertDescription>
            Mật khẩu này chỉ hiển thị <strong>một lần</strong>. Nhân viên phải đổi mật khẩu khi đăng nhập lần đầu.
          </AlertDescription>
        </Alert>
      </div>

      <DialogFooter className="pt-2">
        <Button type="button" onClick={onClose}>
          Đã lưu mật khẩu
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
