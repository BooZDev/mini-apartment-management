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
/** Mật khẩu tạm vừa cấp (USR-02) hoặc vừa đặt lại (USR-08). */
export type TempPasswordInfo = {
  kind: "created" | "reset"
  /** Tên hiển thị của tài khoản, ví dụ "quanly02 (Lê Văn Bình)". */
  accountLabel: string
  temporaryPassword: string
}

/** Mật khẩu tạm chỉ trả một lần, nên hiện riêng cho người cấp sao chép. */
export function TempPasswordDialog({
  result,
  onClose,
}: {
  result: TempPasswordInfo | null
  onClose: () => void
}) {
  return (
    <Dialog open={Boolean(result)} onOpenChange={(open) => !open && onClose()}>
      {result && <TempPasswordContent key={result.temporaryPassword} result={result} onClose={onClose} />}
    </Dialog>
  )
}

function TempPasswordContent({ result, onClose }: { result: TempPasswordInfo; onClose: () => void }) {
  const created = result.kind === "created"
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
        <DialogTitle className="text-lg font-bold text-foreground">
          {created ? "Tạo tài khoản thành công" : "Đặt lại mật khẩu thành công"}
        </DialogTitle>
        <DialogDescription>
          {created ? "Đã tạo tài khoản " : "Đã đặt lại mật khẩu cho "}
          <strong>{result.accountLabel}</strong>. Gửi mật khẩu tạm dưới đây cho người dùng.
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
            Mật khẩu này chỉ hiển thị <strong>một lần</strong>. Người dùng phải đổi mật khẩu ở lần đăng nhập kế tiếp
            {created ? "." : "; các phiên đang đăng nhập của tài khoản đã bị đăng xuất."}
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
