"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { useCurrentUser } from "@/hooks/use-auth"
import { errorMessage, errorStatus } from "@/lib/api"
import { homePathFor } from "@/lib/types/auth"

/** Trang gốc: chưa đăng nhập thì sang màn đăng nhập, đã đăng nhập thì vào trang chính của vai trò. */
export function HomeRedirect() {
  const router = useRouter()
  const { data: user, isPending, error, refetch } = useCurrentUser()
  const serverDown = !user && error && errorStatus(error) !== 401

  useEffect(() => {
    if (isPending || serverDown) return
    router.replace(user ? homePathFor(user) : "/login")
  }, [isPending, serverDown, user, router])

  return (
    <div className="flex min-h-svh flex-1 items-center justify-center p-4">
      {serverDown ? (
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(error, "Không kết nối được máy chủ, vui lòng thử lại")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <Spinner className="size-6 text-primary" />
      )}
    </div>
  )
}
