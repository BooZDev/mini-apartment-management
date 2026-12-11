"use client"

import { CalendarClock, DoorOpen, KeyRound, Lock, LockOpen, LogIn, Mail, Pencil, Phone, ShieldAlert, UserRound } from "lucide-react"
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
import { EMPTY, formatVnDate, formatVnDateTime } from "@/lib/format"
import { ROLE_LABELS } from "@/lib/types/auth"
import type { User } from "@/lib/types/users"
import { UserStatusBadge } from "./user-status-badge"

function Row({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4 shrink-0" />
        {label}
      </span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

/** Chi tiết tài khoản, kèm lối tắt sang các thao tác quản lý tài khoản và đặt lại mật khẩu. */
export function UserDetailDialog({
  userId,
  currentUserId,
  onOpenChange,
  onEdit,
  onToggleLock,
  onResetPassword,
}: {
  userId: string | null
  currentUserId: string
  onOpenChange: (open: boolean) => void
  onEdit: (user: User) => void
  onToggleLock: (user: User) => void
  onResetPassword: (user: User) => void
}) {
  const { data: user, isLoading, isError, error } = useUser(userId)
  const isSelf = user?.id === currentUserId

  return (
    <Dialog open={Boolean(userId)} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <DialogTitle className="text-lg font-bold text-foreground">{user ? user.username : "Chi tiết tài khoản"}</DialogTitle>
            {user && <UserStatusBadge status={user.status} />}
            {user?.mustChangePassword && (
              <Badge variant="outline" className="h-6 rounded-md px-2 text-xs">
                Đang dùng mật khẩu tạm
              </Badge>
            )}
          </div>
          <DialogDescription>{user ? user.fullName : "Đang tải thông tin tài khoản..."}</DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : isError || !user ? (
          <Alert variant="destructive">
            <ShieldAlert className="size-4" />
            <AlertDescription>{errorMessage(error, "Không tải được thông tin tài khoản")}</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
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
            <div className="divide-y rounded-xl border px-4">
              <Row icon={UserRound} label="Họ tên" value={user.fullName} />
              <Row icon={Phone} label="Số điện thoại" value={user.phone || EMPTY} />
              <Row icon={Mail} label="Email" value={user.email || EMPTY} />
              <Row icon={LogIn} label="Đăng nhập gần nhất" value={formatVnDateTime(user.lastLoginAt)} />
              <Row icon={CalendarClock} label="Ngày tạo" value={formatVnDateTime(user.createdAt)} />
              {user.tenant && (
                <Row
                  icon={DoorOpen}
                  label="Phòng thuê"
                  value={
                    <>
                      {user.tenant.roomCode}
                      {user.tenant.readOnlyUntil && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          Chỉ xem đến {formatVnDate(user.tenant.readOnlyUntil)}
                        </span>
                      )}
                    </>
                  }
                />
              )}
            </div>
          </div>
        )}

        {user && (
          <DialogFooter className="flex-wrap gap-2 pt-2 sm:justify-start">
            <Button type="button" variant="outline" onClick={() => onEdit(user)}>
              <Pencil className="size-4" />
              Sửa thông tin
            </Button>
            {!isSelf && (
              <Button type="button" variant="outline" onClick={() => onResetPassword(user)}>
                <KeyRound className="size-4" />
                Đặt lại mật khẩu
              </Button>
            )}
            {!isSelf && (
              <Button
                type="button"
                variant={user.status === "LOCKED" ? "default" : "destructive"}
                onClick={() => onToggleLock(user)}
              >
                {user.status === "LOCKED" ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
                {user.status === "LOCKED" ? "Mở khóa" : "Khóa tài khoản"}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
