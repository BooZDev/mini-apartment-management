"use client"

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  KeyRound,
  Lock,
  LockOpen,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  Plus,
  RotateCcw,
  Search,
  Users,
} from "lucide-react"
import { useEffect, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useUsers } from "@/hooks/use-users"
import { errorMessage } from "@/lib/api"
import { formatVnDateTime } from "@/lib/format"
import { canManageUsers, ROLE_LABELS, type Role, type UserStatus } from "@/lib/types/auth"
import { USER_STATUS_OPTIONS, type CreateUserResult, type User, type UserSortField } from "@/lib/types/users"
import { cn } from "@/lib/utils"
import { ResetPasswordDialog, type ResetPasswordTarget } from "./reset-password-dialog"
import { TempPasswordDialog } from "./temp-password-dialog"
import { UserDetailDialog } from "./user-detail-dialog"
import { UserEditDialog } from "./user-edit-dialog"
import { UserFormDialog } from "./user-form-dialog"
import { UserLockDialog } from "./user-lock-dialog"
import { UserRolesDialog } from "./user-roles-dialog"
import { UserStatusBadge } from "./user-status-badge"

const ALL_VALUE = "ALL"
const DEFAULT_PAGE_SIZE = 10
const ROLE_FILTER_OPTIONS: Role[] = ["SYSTEM_ADMIN", "OWNER", "MANAGER", "ACCOUNTANT", "TENANT"]

const BREADCRUMBS = [{ label: "Tài khoản & Hệ thống" }, { label: "Quản lý tài khoản" }]

export function UsersPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canManageUsers(user.roles)}>
      {(user) => <UsersContent currentUser={user} />}
    </AuthGate>
  )
}

function UsersContent({ currentUser }: { currentUser: User }) {
  const [searchInput, setSearchInput] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [roleFilter, setRoleFilter] = useState<string>(ALL_VALUE)
  const [statusFilter, setStatusFilter] = useState<string>(ALL_VALUE)
  const [sortField, setSortField] = useState<UserSortField>("username")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)

  const [formOpen, setFormOpen] = useState(false)
  const [createdResult, setCreatedResult] = useState<CreateUserResult | null>(null)
  const [rolesUser, setRolesUser] = useState<User | null>(null)
  const [detailUserId, setDetailUserId] = useState<string | null>(null)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [lockTarget, setLockTarget] = useState<User | null>(null)
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null)

  const accountLabel = (user: User) => `${user.username} (${user.fullName})`
  // Mở thao tác từ hộp chi tiết thì đóng hộp chi tiết trước
  const fromDetail = (action: (user: User) => void) => (user: User) => {
    setDetailUserId(null)
    action(user)
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const usersQuery = useUsers({
    q: debouncedQuery || undefined,
    role: roleFilter === ALL_VALUE ? undefined : (roleFilter as Role),
    status: statusFilter === ALL_VALUE ? undefined : (statusFilter as UserStatus),
    page,
    pageSize,
    sort: sortDir === "desc" ? `-${sortField}` : sortField,
  })

  const users = usersQuery.data?.data ?? []
  const meta = usersQuery.data?.meta

  const hasActiveFilters = searchInput.trim() !== "" || roleFilter !== ALL_VALUE || statusFilter !== ALL_VALUE

  const resetFilters = () => {
    setSearchInput("")
    setDebouncedQuery("")
    setRoleFilter(ALL_VALUE)
    setStatusFilter(ALL_VALUE)
    setPage(1)
  }

  const toggleSort = (field: UserSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      setSortDir("asc")
    }
    setPage(1)
  }

  const sortIcon = (field: UserSortField) => {
    if (sortField !== field) return <ArrowUpDown className="size-3.5 text-muted-foreground" />
    return sortDir === "asc" ? (
      <ArrowUp className="size-3.5 text-primary" />
    ) : (
      <ArrowDown className="size-3.5 text-primary" />
    )
  }

  const sortableHead = (field: UserSortField, label: string) => (
    <button
      type="button"
      onClick={() => toggleSort(field)}
      className="inline-flex items-center gap-1 hover:text-foreground"
    >
      {label}
      {sortIcon(field)}
    </button>
  )

  const totalItems = meta?.totalItems ?? users.length
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const endIndex = Math.min(page * pageSize, totalItems)

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Quản lý tài khoản</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mọi tài khoản trong hệ thống. Tạo tài khoản nhân viên, gán vai trò, khóa tài khoản và cấp lại mật khẩu khi cần.
            </p>
          </div>
          <Button type="button" onClick={() => setFormOpen(true)} className="h-10 shrink-0 px-4 shadow-xs">
            <Plus className="size-4" />
            Tạo tài khoản
          </Button>
        </div>

        <section className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="filter-user-q" className="text-xs font-semibold">
                Tìm theo tên đăng nhập, họ tên
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="filter-user-q"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Nhập tên đăng nhập hoặc họ tên..."
                  className="h-10 pl-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filter-user-role" className="text-xs font-semibold">
                Vai trò
              </Label>
              <Select
                value={roleFilter}
                onValueChange={(value) => {
                  setRoleFilter(value)
                  setPage(1)
                }}
              >
                <SelectTrigger id="filter-user-role" className="h-10 w-full">
                  <SelectValue placeholder="Tất cả vai trò" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={ALL_VALUE}>Tất cả vai trò</SelectItem>
                  {ROLE_FILTER_OPTIONS.map((role) => (
                    <SelectItem key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filter-user-status" className="text-xs font-semibold">
                Tình trạng
              </Label>
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStatusFilter(value)
                  setPage(1)
                }}
              >
                <SelectTrigger id="filter-user-status" className="h-10 w-full">
                  <SelectValue placeholder="Tất cả tình trạng" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={ALL_VALUE}>Tất cả tình trạng</SelectItem>
                  {USER_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className="h-10 px-4"
            >
              <RotateCcw className="size-4" />
              Xóa bộ lọc
            </Button>
          </div>
        </section>

        {usersQuery.isError && (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{errorMessage(usersQuery.error, "Không thể tải danh sách tài khoản")}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => usersQuery.refetch()}>
                Thử lại
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div className={cn("transition-opacity", usersQuery.isFetching && !usersQuery.isLoading && "opacity-70")}>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead className="h-11 px-5 text-xs font-semibold">
                    {sortableHead("username", "Tên đăng nhập")}
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">{sortableHead("fullName", "Họ tên")}</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Vai trò</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Tình trạng</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">
                    {sortableHead("lastLoginAt", "Đăng nhập gần nhất")}
                  </TableHead>
                  <TableHead className="h-11 px-5 text-right text-xs font-semibold">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="px-5 py-3.5">
                        <Skeleton className="h-5 w-24" />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Skeleton className="h-5 w-32" />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Skeleton className="h-6 w-28 rounded-md" />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Skeleton className="h-6 w-20 rounded-md" />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Skeleton className="h-5 w-28" />
                      </TableCell>
                      <TableCell className="px-5 py-3.5">
                        <Skeleton className="ml-auto h-8 w-8" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : users.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
                          <Users className="size-6" />
                        </div>
                        <p className="text-sm font-semibold">
                          {hasActiveFilters ? "Không tìm thấy tài khoản phù hợp" : "Chưa có tài khoản nào"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại."
                            : 'Nhấn "Tạo tài khoản" để thêm nhân viên đầu tiên.'}
                        </p>
                        {hasActiveFilters && (
                          <Button type="button" variant="outline" size="sm" onClick={resetFilters} className="mt-4">
                            Xóa bộ lọc
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => {
                    // USR-05 không áp dụng cho tài khoản người thuê (TENANT_ACCOUNT_NOT_EDITABLE)
                    const isTenant = user.roles.includes("TENANT") || user.tenant !== null
                    return (
                      <TableRow key={user.id} className="hover:bg-muted/40">
                        <TableCell className="px-5 py-3.5 font-bold tracking-tight">
                          <button type="button" onClick={() => setDetailUserId(user.id)} className="hover:underline">
                            {user.username}
                          </button>
                          {user.id === currentUser.id && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">(bạn)</span>
                          )}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-muted-foreground">{user.fullName}</TableCell>
                        <TableCell className="px-4 py-3.5">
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
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <UserStatusBadge status={user.status} />
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-muted-foreground">
                          {formatVnDateTime(user.lastLoginAt)}
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                title="Thao tác khác"
                                aria-label={`Thao tác khác với tài khoản ${user.username}`}
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem onSelect={() => setDetailUserId(user.id)}>
                                <Eye />
                                Xem chi tiết
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => setEditUser(user)}>
                                <Pencil />
                                Sửa thông tin
                              </DropdownMenuItem>
                              {!isTenant && (
                                <DropdownMenuItem onSelect={() => setRolesUser(user)}>
                                  <ShieldCheck />
                                  Gán lại vai trò
                                </DropdownMenuItem>
                              )}
                              {user.id !== currentUser.id && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onSelect={() => setResetTarget({ userId: user.id, accountLabel: accountLabel(user) })}
                                  >
                                    <KeyRound />
                                    Đặt lại mật khẩu
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    variant={user.status === "LOCKED" ? "default" : "destructive"}
                                    onSelect={() => setLockTarget(user)}
                                  >
                                    {user.status === "LOCKED" ? <LockOpen /> : <Lock />}
                                    {user.status === "LOCKED" ? "Mở khóa" : "Khóa tài khoản"}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {!usersQuery.isLoading && totalItems > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground sm:flex-row">
              <div className="flex items-center gap-3">
                <span>
                  Hiển thị{" "}
                  <strong>
                    {startIndex}-{endIndex}
                  </strong>{" "}
                  trong tổng số <strong>{totalItems}</strong> tài khoản
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Mỗi trang:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(val) => {
                      setPageSize(Number(val))
                      setPage(1)
                    }}
                  >
                    <SelectTrigger size="sm" className="h-7 w-16 bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {[10, 20, 50].map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span>
                  Trang <strong>{page}</strong> / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  aria-label="Trang sau"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <UserFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={setCreatedResult} />
      <TempPasswordDialog
        result={
          createdResult && {
            kind: "created",
            accountLabel: accountLabel(createdResult.user),
            temporaryPassword: createdResult.temporaryPassword,
          }
        }
        onClose={() => setCreatedResult(null)}
      />
      <UserRolesDialog user={rolesUser} onOpenChange={(open) => !open && setRolesUser(null)} />
      <UserDetailDialog
        userId={detailUserId}
        currentUserId={currentUser.id}
        onOpenChange={(open) => !open && setDetailUserId(null)}
        onEdit={fromDetail(setEditUser)}
        onToggleLock={fromDetail(setLockTarget)}
        onResetPassword={fromDetail((user) => setResetTarget({ userId: user.id, accountLabel: accountLabel(user) }))}
      />
      <UserEditDialog user={editUser} onOpenChange={(open) => !open && setEditUser(null)} />
      <UserLockDialog user={lockTarget} onOpenChange={(open) => !open && setLockTarget(null)} />
      <ResetPasswordDialog target={resetTarget} onClose={() => setResetTarget(null)} />
    </>
  )
}
