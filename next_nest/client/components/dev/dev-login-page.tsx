"use client"

import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, FlaskConical, LogIn } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { AshesMark } from "@/components/brand/ashes-mark"
import { ThemeToggle } from "@/components/theme-toggle"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { authKeys, useCurrentUser, useLogin } from "@/hooks/use-auth"
import { errorMessage } from "@/lib/api"
import { logout } from "@/lib/api/auth"
import { DEMO_ACCOUNTS, SEED_ACCOUNTS, type TestAccount } from "@/lib/dev/test-accounts"
import { homePathFor, ROLE_LABELS } from "@/lib/types/auth"

/** Đăng nhập nhanh bằng tài khoản thử, chỉ dùng khi phát triển (app/dev/login chặn ở production). */
export function DevLoginPage({ password }: { password: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: currentUser } = useCurrentUser()
  const login = useLogin()
  const [pendingUser, setPendingUser] = useState<string | null>(null)
  const [error, setError] = useState<{ username: string; message: string } | null>(null)

  const signIn = async (account: TestAccount) => {
    setError(null)
    setPendingUser(account.username)
    // Đổi tài khoản: đóng phiên cũ trước (lỗi như phiên đã hết thì bỏ qua) và xóa dữ liệu của phiên đó,
    // để nếu đăng nhập tài khoản mới thất bại thì trang hiện đúng là chưa đăng nhập
    if (currentUser) {
      await logout().catch(() => undefined)
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" })
      queryClient.setQueryData(authKeys.me, null)
    }
    login.mutate(
      { username: account.username, password },
      {
        onSuccess: (user) => {
          toast.success(`Xin chào, ${user.fullName}!`)
          router.replace(homePathFor(user))
        },
        onError: (err) => {
          setError({ username: account.username, message: errorMessage(err, "Không đăng nhập được, vui lòng thử lại") })
          setPendingUser(null)
        },
      },
    )
  }

  return (
    <div className="flex min-h-svh flex-1 flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center justify-between border-b bg-card px-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <AshesMark className="size-9" />
          <div className="leading-tight">
            <p className="text-base font-extrabold tracking-[0.18em] text-primary">ASHES</p>
            <p className="text-xs text-muted-foreground">Phần mềm quản lý chung cư mini</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <FlaskConical className="size-3.5" />
            Chỉ khi phát triển
          </Badge>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Đăng nhập nhanh tài khoản thử</h1>
          <p className="text-sm text-muted-foreground">
            Bấm vào một tài khoản để đăng nhập bằng mật khẩu chung của dữ liệu mẫu. Trang này chỉ có khi chạy{" "}
            <code className="font-mono">next dev</code>; bản build production trả về 404.
          </p>
        </div>

        {currentUser && (
          <p className="rounded-lg border bg-card px-4 py-3 text-sm">
            Đang đăng nhập: <span className="font-semibold">{currentUser.fullName}</span>{" "}
            <span className="text-muted-foreground">@{currentUser.username}</span>. Chọn tài khoản khác để đổi.
          </p>
        )}

        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>
              <span className="font-semibold">@{error.username}:</span> {error.message}
            </AlertDescription>
          </Alert>
        )}

        <AccountGroup
          title="Tài khoản trong supabase/seed.sql"
          hint="Có sẵn sau khi dựng CSDL (supabase start, db reset hoặc pnpm db:test)."
          accounts={SEED_ACCOUNTS}
          pendingUser={pendingUser}
          onSelect={signIn}
        />
        <AccountGroup
          title="Tài khoản của dữ liệu demo"
          hint="Chỉ có sau khi chạy pnpm db:demo; chưa chạy thì đăng nhập sẽ báo sai tài khoản."
          accounts={DEMO_ACCOUNTS}
          pendingUser={pendingUser}
          onSelect={signIn}
        />

        <p className="text-xs text-muted-foreground">
          API giới hạn 10 lần đăng nhập mỗi phút cho mỗi địa chỉ IP; đổi tài khoản liên tục quá nhanh sẽ bị tạm chặn.
        </p>

        <Button variant="link" className="self-start px-0" asChild>
          <Link href="/login">
            <ArrowLeft className="size-4" />
            Về trang đăng nhập thường
          </Link>
        </Button>
      </main>
    </div>
  )
}

function AccountGroup({
  title,
  hint,
  accounts,
  pendingUser,
  onSelect,
}: {
  title: string
  hint: string
  accounts: TestAccount[]
  pendingUser: string | null
  onSelect: (account: TestAccount) => void
}) {
  return (
    <section className="space-y-3" aria-label={title}>
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ul className="grid gap-3 md:grid-cols-2">
        {accounts.map((account) => {
          const pending = pendingUser === account.username
          return (
            <li key={account.username}>
              <button
                type="button"
                disabled={pendingUser !== null}
                onClick={() => onSelect(account)}
                className="flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex-1 space-y-1">
                  <span className="block font-semibold">{account.fullName}</span>
                  <span className="block font-mono text-xs text-muted-foreground">@{account.username}</span>
                  <span className="flex flex-wrap gap-1 pt-1">
                    {account.roles.map((role) => (
                      <Badge key={role} variant="secondary">
                        {ROLE_LABELS[role]}
                      </Badge>
                    ))}
                  </span>
                  {account.note && <span className="block text-xs text-muted-foreground">{account.note}</span>}
                </span>
                {pending ? (
                  <Spinner className="mt-0.5 size-4 text-primary" aria-label="Đang đăng nhập" />
                ) : (
                  <LogIn className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
