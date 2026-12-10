"use client"

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FilePlus2,
  FileText,
  KeyRound,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
  Users,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { useContracts } from "@/hooks/use-contracts"
import { errorMessage } from "@/lib/api"
import { formatDateRange, formatVnd, formatVnDate, todayIsoDate } from "@/lib/format"
import { canManageRooms, canViewContracts, isTenant, type User } from "@/lib/types/auth"
import { daysUntil, type ContractSortField, type ContractsQueryParams } from "@/lib/types/contracts"
import { getOccupantVisibility } from "@/lib/types/occupants"
import { cn } from "@/lib/utils"
import { ResetPasswordDialog, type ResetPasswordTarget } from "@/components/users/reset-password-dialog"
import { EXPIRING_SOON_DAYS } from "./contract-detail-view"
import { ContractStatusBadge, ExpiringBadge } from "./contract-status-badge"
import { MyContract } from "./my-contract"
import { PickRoomDialog } from "./pick-room-dialog"

// Người thuê mở trang này từ nhóm "Người thuê" trên thanh bên
const breadcrumbsFor = (user: User) =>
  canViewContracts(user.roles)
    ? [{ label: "Quản lý vận hành" }, { label: "Hợp đồng thuê" }]
    : [{ label: "Người thuê" }, { label: "Hợp đồng thuê" }]
const DEFAULT_PAGE_SIZE = 10

type StatusFilter = "ALL" | "ACTIVE" | "UPCOMING" | "EXPIRING" | "ENDED"

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Tất cả hợp đồng" },
  { value: "ACTIVE", label: "Đang hiệu lực" },
  { value: "UPCOMING", label: "Sắp hiệu lực" },
  { value: "EXPIRING", label: `Hết hạn trong ${EXPIRING_SOON_DAYS} ngày` },
  { value: "ENDED", label: "Đã kết thúc, đã hủy" },
]

function filterParams(filter: StatusFilter): Pick<ContractsQueryParams, "status" | "expiringWithinDays"> {
  if (filter === "ALL") return {}
  if (filter === "EXPIRING") return { expiringWithinDays: EXPIRING_SOON_DAYS }
  return { status: filter }
}

export function ContractsPageClient() {
  return (
    <AuthGate breadcrumbs={breadcrumbsFor} allow={(user) => canViewContracts(user.roles) || isTenant(user.roles)}>
      {(user) => (canViewContracts(user.roles) ? <ContractsContent user={user} /> : <MyContract user={user} />)}
    </AuthGate>
  )
}

/** Số hợp đồng theo từng tình trạng; bấm vào để lọc. */
function StatCard({
  label,
  filter,
  active,
  tone,
  onSelect,
}: {
  label: string
  filter: Exclude<StatusFilter, "ALL">
  active: boolean
  tone: string
  onSelect: (filter: StatusFilter) => void
}) {
  const query = useContracts({ ...filterParams(filter), pageSize: 1 })
  return (
    <button
      type="button"
      onClick={() => onSelect(active ? "ALL" : filter)}
      aria-pressed={active}
      className={cn(
        "rounded-2xl border bg-card p-4 text-left shadow-xs transition-colors hover:border-primary/40",
        active && "border-primary ring-2 ring-primary/15",
      )}
    >
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      <span className={cn("mt-1 block h-8 text-2xl font-bold tabular-nums", tone)}>
        {query.isLoading ? (
          <span className="inline-block h-8 w-10 animate-pulse rounded-md bg-muted" />
        ) : (
          (query.data?.meta.totalItems ?? "-")
        )}
      </span>
    </button>
  )
}

function ContractsContent({ user }: { user: User }) {
  const canManage = canManageRooms(user.roles)
  const occupantVisibility = getOccupantVisibility(user.roles)
  const canViewOccupants = occupantVisibility === "FULL" || occupantVisibility === "BASIC"
  const today = todayIsoDate()

  const [searchInput, setSearchInput] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [sortField, setSortField] = useState<ContractSortField>("startDate")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [pickRoomOpen, setPickRoomOpen] = useState(false)
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const contractsQuery = useContracts({
    q: debouncedQuery || undefined,
    ...filterParams(statusFilter),
    page,
    pageSize,
    sort: sortDir === "desc" ? `-${sortField}` : sortField,
  })

  const contracts = contractsQuery.data?.data ?? []
  const meta = contractsQuery.data?.meta
  const hasActiveFilters = searchInput.trim() !== "" || statusFilter !== "ALL"

  const selectFilter = (filter: StatusFilter) => {
    setStatusFilter(filter)
    setPage(1)
  }

  const resetFilters = () => {
    setSearchInput("")
    setDebouncedQuery("")
    selectFilter("ALL")
  }

  const toggleSort = (field: ContractSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField(field)
      setSortDir(field === "roomCode" ? "asc" : "desc")
    }
    setPage(1)
  }

  const sortableHead = (field: ContractSortField, label: string) => (
    <button type="button" onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 hover:text-foreground">
      {label}
      {sortField !== field ? (
        <ArrowUpDown className="size-3.5 text-muted-foreground" />
      ) : sortDir === "asc" ? (
        <ArrowUp className="size-3.5 text-primary" />
      ) : (
        <ArrowDown className="size-3.5 text-primary" />
      )}
    </button>
  )

  const totalItems = meta?.totalItems ?? contracts.length
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const startIndex = totalItems === 0 ? 0 : (page - 1) * pageSize + 1
  const endIndex = Math.min(page * pageSize, totalItems)

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Hợp đồng thuê</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Hợp đồng của mọi phòng: thời hạn, giá thuê, tiền cọc và tình trạng hiệu lực.
            </p>
          </div>
          {canManage && (
            <Button type="button" onClick={() => setPickRoomOpen(true)} className="h-10 shrink-0 px-4 shadow-xs">
              <FilePlus2 className="size-4" />
              Lập hợp đồng
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Đang hiệu lực" filter="ACTIVE" tone="text-primary" active={statusFilter === "ACTIVE"} onSelect={selectFilter} />
          <StatCard
            label="Sắp hiệu lực"
            filter="UPCOMING"
            tone="text-sky-700 dark:text-sky-300"
            active={statusFilter === "UPCOMING"}
            onSelect={selectFilter}
          />
          <StatCard
            label={`Hết hạn trong ${EXPIRING_SOON_DAYS} ngày`}
            filter="EXPIRING"
            tone="text-amber-700 dark:text-amber-300"
            active={statusFilter === "EXPIRING"}
            onSelect={selectFilter}
          />
          <StatCard
            label="Đã kết thúc, đã hủy"
            filter="ENDED"
            tone="text-muted-foreground"
            active={statusFilter === "ENDED"}
            onSelect={selectFilter}
          />
        </div>

        <section className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.6fr_1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="filter-contract-q" className="text-xs font-semibold">
                Tìm kiếm
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="filter-contract-q"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Tên người thuê chính hoặc mã phòng (gõ không dấu được)..."
                  className="h-10 pl-9"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="filter-contract-status" className="text-xs font-semibold">
                Tình trạng
              </Label>
              <Select value={statusFilter} onValueChange={(value) => selectFilter(value as StatusFilter)}>
                <SelectTrigger id="filter-contract-status" className="w-full data-[size=default]:h-10">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="button" variant="secondary" onClick={resetFilters} disabled={!hasActiveFilters} className="h-10 px-4">
              <RotateCcw className="size-4" />
              Xóa bộ lọc
            </Button>
          </div>
        </section>

        {contractsQuery.isError && (
          <Alert variant="destructive">
            <AlertDescription className="flex items-center justify-between gap-4">
              <span>{errorMessage(contractsQuery.error, "Không thể tải danh sách hợp đồng")}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => contractsQuery.refetch()}>
                Thử lại
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
          <div className={cn("transition-opacity", contractsQuery.isFetching && !contractsQuery.isLoading && "opacity-70")}>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead className="h-11 px-5 text-xs font-semibold">{sortableHead("roomCode", "Phòng")}</TableHead>
                  <TableHead className="h-11 px-3 text-xs font-semibold">Người thuê chính</TableHead>
                  <TableHead className="h-11 px-3 text-xs font-semibold">{sortableHead("startDate", "Thời hạn")}</TableHead>
                  <TableHead className="h-11 px-3 text-xs font-semibold">{sortableHead("endDate", "Kết thúc")}</TableHead>
                  <TableHead className="h-11 px-3 text-right text-xs font-semibold">Giá thuê / tháng</TableHead>
                  <TableHead className="h-11 px-3 text-xs font-semibold">Tình trạng</TableHead>
                  <TableHead className="h-11 px-5 text-right text-xs font-semibold">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contractsQuery.isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      {Array.from({ length: 7 }).map((__, cell) => (
                        <TableCell key={cell} className="px-3 py-3.5">
                          <Skeleton className="h-5 w-full max-w-28" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : contracts.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={7} className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center">
                        <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
                          <FileText className="size-6" />
                        </div>
                        <p className="text-sm font-semibold">
                          {hasActiveFilters ? "Không tìm thấy hợp đồng phù hợp" : "Chưa có hợp đồng nào"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Thử đổi từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại."
                            : canManage
                              ? 'Nhấn "Lập hợp đồng" để nhập hợp đồng đã ký cho một phòng.'
                              : "Danh sách hợp đồng hiện đang trống."}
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
                  contracts.map((contract) => {
                    const daysLeft = daysUntil(contract.endDate, today)
                    const expiringSoon = contract.status === "ACTIVE" && daysLeft <= EXPIRING_SOON_DAYS
                    const detailHref = `/contracts/${contract.id}`
                    return (
                      <TableRow key={contract.id} className="hover:bg-muted/40">
                        <TableCell className="px-5 py-3.5">
                          <Link href={detailHref} className="font-bold tracking-tight hover:underline">
                            {contract.roomCode}
                          </Link>
                          <p className="text-xs text-muted-foreground">{contract.contractNumber ?? "Chưa ghi số"}</p>
                        </TableCell>
                        <TableCell className="px-3 py-3.5 font-medium">{contract.primaryTenant.fullName}</TableCell>
                        <TableCell className="px-3 py-3.5 text-muted-foreground tabular-nums">
                          {formatDateRange(contract.startDate, contract.endDate)}
                        </TableCell>
                        <TableCell className="px-3 py-3.5">
                          {expiringSoon ? (
                            <ExpiringBadge daysLeft={daysLeft} />
                          ) : contract.status === "UPCOMING" ? (
                            <span className="text-xs text-muted-foreground">Bắt đầu sau {daysUntil(contract.startDate, today)} ngày</span>
                          ) : contract.status === "ACTIVE" ? (
                            <span className="text-xs text-muted-foreground">Còn {daysLeft} ngày</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              {contract.cancelledBeforeStart ? "Hủy" : "Kết thúc"} ngày {formatVnDate(contract.endedOn)}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="px-3 py-3.5 text-right font-medium tabular-nums">
                          {formatVnd(contract.currentMonthlyRent)}
                        </TableCell>
                        <TableCell className="px-3 py-3.5">
                          <ContractStatusBadge contract={contract} />
                        </TableCell>
                        <TableCell className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button asChild variant="outline" size="sm" className="h-8">
                              <Link href={detailHref}>
                                <Eye className="size-3.5" />
                                Chi tiết
                              </Link>
                            </Button>
                            {(canManage || canViewOccupants) && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-sm"
                                    title="Thao tác khác"
                                    aria-label={`Thao tác khác với hợp đồng phòng ${contract.roomCode}`}
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                  {canManage && contract.status !== "ENDED" && (
                                    <DropdownMenuItem asChild>
                                      <Link href={`/rooms/${contract.roomId}/contracts/${contract.id}/edit`}>
                                        <Pencil className="size-4" />
                                        Sửa hợp đồng
                                      </Link>
                                    </DropdownMenuItem>
                                  )}
                                  {canViewOccupants && (
                                    <DropdownMenuItem asChild>
                                      <Link href={`/rooms/${contract.roomId}/occupants`}>
                                        <Users className="size-4" />
                                        Người ở phòng {contract.roomCode}
                                      </Link>
                                    </DropdownMenuItem>
                                  )}
                                  {canManage && (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onSelect={() =>
                                          setResetTarget({
                                            userId: contract.tenantUserId,
                                            accountLabel: `người thuê ${contract.primaryTenant.fullName}, phòng ${contract.roomCode}`,
                                          })
                                        }
                                      >
                                        <KeyRound className="size-4" />
                                        Đặt lại mật khẩu người thuê
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col gap-3 border-t px-5 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-muted-foreground">
              {totalItems === 0 ? "Không có hợp đồng" : `Hiển thị ${startIndex} đến ${endIndex} trên ${totalItems} hợp đồng`}
            </p>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Số dòng</span>
                <Select
                  value={String(pageSize)}
                  onValueChange={(value) => {
                    setPageSize(Number(value))
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="h-8 w-18" aria-label="Số dòng mỗi trang">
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
              <div className="flex items-center gap-1">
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
                <span className="min-w-16 text-center text-xs tabular-nums">
                  {page} / {totalPages}
                </span>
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
          </div>
        </section>
      </div>

      {canManage && <PickRoomDialog open={pickRoomOpen} onOpenChange={setPickRoomOpen} />}
      {canManage && <ResetPasswordDialog target={resetTarget} onClose={() => setResetTarget(null)} />}
    </>
  )
}
