"use client"

import { ForbiddenView } from "@/components/auth/forbidden-view"
import { AppShell, type Crumb } from "@/components/layout/app-shell"
import { ThemeToggle } from "@/components/theme-toggle"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { redirect, useRouter } from "next/navigation"
import { useEffect } from "react"
import { useCurrentUser } from "@/hooks/use-auth"
import { errorMessage, errorStatus } from "@/lib/api"
import { homePathFor, type User } from "@/lib/types/auth"

function CenteredPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-1 items-center justify-center p-4">
      <ThemeToggle className="absolute top-4 right-4" />
      {children}
    </div>
  )
}

/**
 * Trang cần đăng nhập: chưa đăng nhập thì chuyển sang màn đăng nhập rồi quay lại (AC-01-07);
 * đang dùng mật khẩu được cấp thì chặn (AUTH-04); vai trò không phù hợp thì báo không có quyền.
 */
export function AuthGate({
  breadcrumbs,
  allow,
  allowPasswordChange = false,
  children,
}: {
  /** Trang dùng chung cho nhiều vai trò thì truyền hàm để breadcrumb theo nhóm menu của người đang xem. */
  breadcrumbs: Crumb[] | ((user: User) => Crumb[])
  allow?: (user: User) => boolean
  allowPasswordChange?: boolean
  children: (user: User) => React.ReactNode
}) {
  const router = useRouter()
  const { data: user, isPending, error, refetch } = useCurrentUser()
  const signedOut = !isPending && !user && (!error || errorStatus(error) === 401)

  useEffect(() => {
    if (!signedOut) return
    const next = `${window.location.pathname}${window.location.search}`
    router.replace(`/login?next=${encodeURIComponent(next)}`)
  }, [signedOut, router])

  if (isPending || signedOut) {
    return (
      <CenteredPage>
        <Spinner className="size-6 text-primary" />
      </CenteredPage>
    )
  }

  if (!user) {
    return (
      <CenteredPage>
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(error, "Không kết nối được máy chủ, vui lòng thử lại")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      </CenteredPage>
    )
  }

  if (user.mustChangePassword && !allowPasswordChange) {
    redirect("/change-password")
  }

  const crumbs = typeof breadcrumbs === "function" ? breadcrumbs(user) : breadcrumbs

  if (allow && !allow(user)) {
    return (
      <AppShell user={user} breadcrumbs={crumbs}>
        <ForbiddenView actionLabel="Về trang chính" onAction={() => router.push(homePathFor(user))} />
      </AppShell>
    )
  }

  return (
    <AppShell user={user} breadcrumbs={crumbs}>
      {children(user)}
    </AppShell>
  )
}
