"use client"

import { useState } from "react"
import { Plus, History, CalendarDays, CircleDollarSign, MoreHorizontal, Pencil, Power, PowerOff, Trash2 } from "lucide-react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  useChargePrices,
  useChargeTypes,
  useDeleteChargePrice,
  useUpdateChargeType,
  type ChargePrice,
  type ChargeType,
} from "@/hooks/use-charge-types"
import { errorMessage } from "@/lib/api"
import { formatVnd, formatVnDate } from "@/lib/format"
import { toast } from "sonner"
import { ChargeTypeDialog } from "./charge-type-dialog"
import { ChargeTypeEditDialog } from "./charge-type-edit-dialog"

const BREADCRUMBS = [{ label: "Quản lý vận hành" }, { label: "Bảng giá khoản thu" }]

const CALCULATION_METHOD_LABELS: Record<ChargeType["calculationMethod"], string> = {
  CONTRACT_RENT: "Theo hợp đồng",
  METER: "Theo chỉ số",
  PER_PERSON: "Theo người",
  PER_ROOM: "Theo phòng",
  PER_VEHICLE: "Theo xe",
  MANUAL: "Nhập tay",
}

export function ChargeTypesWorkspace() {
  return (
    <AuthGate
      breadcrumbs={BREADCRUMBS}
      allow={(user) =>
        user.roles.includes("OWNER") || user.roles.includes("MANAGER") || user.roles.includes("ACCOUNTANT")
      }
    >
      {(user) => <ChargeTypesContent canManage={user.roles.includes("OWNER")} />}
    </AuthGate>
  )
}

type StatusFilter = "ACTIVE" | "INACTIVE" | "ALL"

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "ACTIVE", label: "Đang áp dụng" },
  { value: "INACTIVE", label: "Ngừng áp dụng" },
  { value: "ALL", label: "Tất cả khoản thu" },
]

function ChargeTypesContent({ canManage }: { canManage: boolean }) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ACTIVE")
  const chargeTypesQuery = useChargeTypes(statusFilter === "ALL" ? undefined : statusFilter === "ACTIVE")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [priceTarget, setPriceTarget] = useState<ChargeType | null>(null)
  const [historyTarget, setHistoryTarget] = useState<ChargeType | null>(null)
  const [priceToDelete, setPriceToDelete] = useState<ChargePrice | null>(null)
  const [editTarget, setEditTarget] = useState<ChargeType | null>(null)
  const [toggleTarget, setToggleTarget] = useState<ChargeType | null>(null)
  const updateMutation = useUpdateChargeType()
  const pricesQuery = useChargePrices(historyTarget?.id ?? null)
  const deletePriceMutation = useDeleteChargePrice()
  const chargeTypes = (chargeTypesQuery.data ?? []).filter(
    (chargeType) => chargeType.calculationMethod !== "CONTRACT_RENT",
  )

  const closeForm = () => {
    setDialogOpen(false)
    setPriceTarget(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bảng giá khoản thu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quản lý các khoản thu và lịch sử đơn giá theo ngày hiệu lực.
          </p>
        </div>
        {canManage && (
          <Button
            type="button"
            className="h-10 shrink-0 px-4 shadow-xs"
            onClick={() => {
              setPriceTarget(null)
              setDialogOpen(true)
            }}
          >
            <Plus className="size-4" />
            Thêm khoản thu
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex items-center justify-end gap-2">
            <Label htmlFor="filter-charge-status" className="text-xs font-semibold">
              Tình trạng
            </Label>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as StatusFilter)}>
              <SelectTrigger id="filter-charge-status" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {chargeTypesQuery.isPending ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : chargeTypesQuery.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(chargeTypesQuery.error, "Không thể tải bảng giá khoản thu")}</AlertDescription>
            </Alert>
          ) : chargeTypes.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {statusFilter === "INACTIVE" ? "Không có khoản thu nào đã ngừng áp dụng." : "Chưa có khoản thu nào."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Khoản thu</TableHead>
                    <TableHead>Cách tính, phạm vi</TableHead>
                    <TableHead>Đơn giá hiện hành</TableHead>
                    <TableHead>Hiệu lực từ</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {chargeTypes.map((chargeType) => (
                    <TableRow key={chargeType.id}>
                      <TableCell className="font-medium">{chargeType.name}</TableCell>
                      <TableCell>
                        {CALCULATION_METHOD_LABELS[chargeType.calculationMethod]}
                        {chargeType.meterType && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({chargeType.meterType === "ELECTRICITY" ? "điện" : "nước"})
                          </span>
                        )}
                        <span className="block text-xs text-muted-foreground">
                          {chargeType.isMandatory ? "Mọi hợp đồng" : "Hợp đồng có đăng ký"}
                        </span>
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap tabular-nums">
                        {chargeType.currentPrice ? (
                          <>{formatVnd(chargeType.currentPrice.unitPrice)} / {chargeType.unit}</>
                        ) : chargeType.calculationMethod === "CONTRACT_RENT" ? (
                          <span className="text-muted-foreground">Theo hợp đồng</span>
                        ) : (
                          <span className="text-muted-foreground">Chưa có đơn giá hiệu lực</span>
                        )}
                      </TableCell>
                      <TableCell>{formatVnDate(chargeType.currentPrice?.effectiveFrom)}</TableCell>
                      <TableCell>
                        <Badge variant={chargeType.isActive ? "default" : "secondary"}>
                          {chargeType.isActive ? "Đang áp dụng" : "Ngừng áp dụng"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => setHistoryTarget(chargeType)}>
                            <History className="size-3.5" />
                            Lịch sử giá
                          </Button>
                          {canManage && chargeType.calculationMethod !== "CONTRACT_RENT" && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setPriceTarget(chargeType)
                                setDialogOpen(true)
                              }}
                            >
                              <Plus className="size-3.5" />
                              Thêm giá
                            </Button>
                          )}
                          {canManage && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  title="Thao tác khác"
                                  aria-label={`Thao tác khác với khoản thu ${chargeType.name}`}
                                >
                                  <MoreHorizontal className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuItem onSelect={() => setEditTarget(chargeType)}>
                                  <Pencil />
                                  Sửa khoản thu
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  variant={chargeType.isActive ? "destructive" : "default"}
                                  onSelect={() => setToggleTarget(chargeType)}
                                >
                                  {chargeType.isActive ? <PowerOff /> : <Power />}
                                  {chargeType.isActive ? "Ngừng áp dụng" : "Áp dụng lại"}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {dialogOpen && (
        <ChargeTypeDialog
          open={dialogOpen}
          onOpenChange={(open) => {
            if (!open) closeForm()
          }}
          chargeType={priceTarget}
        />
      )}

      <Dialog open={Boolean(historyTarget)} onOpenChange={(open) => !open && setHistoryTarget(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Lịch sử đơn giá</DialogTitle>
            <DialogDescription>{historyTarget?.name}</DialogDescription>
          </DialogHeader>
          {pricesQuery.isPending ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : pricesQuery.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage(pricesQuery.error, "Không thể tải lịch sử đơn giá")}</AlertDescription>
            </Alert>
          ) : pricesQuery.data?.length ? (
            <div className="max-h-[60vh] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ngày hiệu lực</TableHead>
                    <TableHead>Đơn giá</TableHead>
                    <TableHead>Đã dùng lập hóa đơn</TableHead>
                    {canManage && <TableHead className="text-right">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pricesQuery.data.map((price) => (
                    <TableRow key={price.id}>
                      <TableCell className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <CalendarDays className="size-4 text-muted-foreground" />
                          {formatVnDate(price.effectiveFrom)}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono">
                        <span className="inline-flex items-center gap-1">
                          <CircleDollarSign className="size-4 text-muted-foreground" />
                          {formatVnd(price.unitPrice)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={price.isUsed ? "secondary" : "outline"}>
                          {price.isUsed ? "Đã sử dụng" : "Chưa sử dụng"}
                        </Badge>
                      </TableCell>
                      {canManage && (
                        <TableCell className="text-right">
                          {!price.isUsed && (pricesQuery.data?.length ?? 0) > 1 ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setPriceToDelete(price)}
                            >
                              <Trash2 className="size-3.5 text-destructive" />
                              Xóa
                            </Button>
                          ) : price.isUsed ? (
                            <span className="text-xs text-muted-foreground">Không thể xóa giá đã dùng</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">Giá duy nhất</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Chưa có lịch sử đơn giá.</p>
          )}
        </DialogContent>
      </Dialog>

      <ChargeTypeEditDialog chargeType={editTarget} onOpenChange={(open) => !open && setEditTarget(null)} />

      {/* Ngừng hoặc áp dụng lại khoản thu cho các kỳ mới */}
      <AlertDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => !open && !updateMutation.isPending && setToggleTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggleTarget?.isActive ? "Ngừng áp dụng khoản thu?" : "Áp dụng lại khoản thu?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggleTarget?.isActive
                ? `"${toggleTarget?.name}" sẽ không được tính trong các kỳ lập hóa đơn mới. Hóa đơn đã phát hành giữ nguyên.`
                : `"${toggleTarget?.name}" sẽ được tính lại từ kỳ lập hóa đơn kế tiếp.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateMutation.isPending}>Hủy</AlertDialogCancel>
            <Button
              type="button"
              variant={toggleTarget?.isActive ? "destructive" : "default"}
              disabled={updateMutation.isPending}
              onClick={() => {
                if (!toggleTarget) return
                const nextActive = !toggleTarget.isActive
                updateMutation.mutate(
                  { chargeTypeId: toggleTarget.id, payload: { isActive: nextActive } },
                  {
                    onSuccess: () => {
                      toast.success(nextActive ? "Đã áp dụng lại khoản thu." : "Đã ngừng áp dụng khoản thu.")
                      setToggleTarget(null)
                    },
                    onError: (error) => toast.error(errorMessage(error, "Không cập nhật được khoản thu")),
                  },
                )
              }}
            >
              {updateMutation.isPending ? "Đang lưu..." : toggleTarget?.isActive ? "Ngừng áp dụng" : "Áp dụng lại"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(priceToDelete)} onOpenChange={(open) => !open && setPriceToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa đơn giá?</AlertDialogTitle>
            <AlertDialogDescription>
              Chỉ đơn giá chưa được dùng trong hóa đơn mới có thể xóa. Thao tác này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePriceMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePriceMutation.isPending}
              onClick={() => {
                if (!historyTarget || !priceToDelete) return
                deletePriceMutation.mutate(
                  { chargeTypeId: historyTarget.id, priceId: priceToDelete.id },
                  {
                    onSuccess: () => {
                      toast.success("Đã xóa đơn giá.")
                      setPriceToDelete(null)
                    },
                    onError: (error) => toast.error(errorMessage(error, "Không thể xóa đơn giá")),
                  },
                )
              }}
            >
              {deletePriceMutation.isPending ? "Đang xóa..." : "Xóa đơn giá"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
