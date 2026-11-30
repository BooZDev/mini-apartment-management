"use client"

import { AlertCircle } from "lucide-react"
import type { ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/hooks/use-users"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnDateTime } from "@/lib/format"
import { ROLE_LABELS } from "@/lib/types/auth"
import { UserStatusBadge } from "./user-status-badge"

/** USR-03: chi tiết một tài khoản, đọc lại từ API để luôn là dữ liệu mới nhất. */
export function UserDetailDialog({
  userId,
  onOpenChange,
}: {
  userId: string | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={Boolean(userId)} onOpenChange={onOpenChange}>
      {userId && <UserDetailContent userId={userId} onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] items-start gap-3 py-2.5 text-sm">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

function UserDetailContent({ userId, onClose }: { userId: string; onClose: () => void }) {
  const query = useUser(userId)
  const user = query.data

  return (
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold text-foreground">Chi tiết tài khoản</DialogTitle>
        <DialogDescription>Thông tin tài khoản và trạng thái hiện tại.</DialogDescription>
      </DialogHeader>

      {query.isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      )}

      {query.isError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(query.error, "Không thể tải thông tin tài khoản")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {user && (
        <dl className="divide-y">
          <Row label="Tên đăng nhập">
            <span className="font-bold tracking-tight">{user.username}</span>
          </Row>
          <Row label="Họ tên">{user.fullName}</Row>
          <Row label="Số điện thoại">{user.phone ?? EMPTY}</Row>
          <Row label="Email">{user.email ?? EMPTY}</Row>
          <Row label="Vai trò">
            <div className="flex flex-wrap gap-1.5">
              {user.roles.map((role) => (
                <Badge
                  key={role}
                  variant="outline"
                  className="h-6 rounded-md border-primary/20 bg-secondary px-2 text-xs font-medium text-primary"
                >
                  {ROLE_LABELS[role]}
                </Badge>
              ))}
            </div>
          </Row>
          <Row label="Tình trạng">
            <UserStatusBadge status={user.status} />
          </Row>
          {user.tenant && <Row label="Phòng đang thuê">{user.tenant.roomCode}</Row>}
          <Row label="Đổi mật khẩu lần đầu">{user.mustChangePassword ? "Chưa đổi" : "Đã đổi"}</Row>
          <Row label="Đăng nhập gần nhất">{formatVnDateTime(user.lastLoginAt)}</Row>
          <Row label="Ngày tạo">{formatVnDateTime(user.createdAt)}</Row>
        </dl>
      )}

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Đóng
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
