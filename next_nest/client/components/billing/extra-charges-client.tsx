"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, CalendarRange, Plus, ReceiptText, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { MoneyInput } from "@/components/ui/money-input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useBillingPeriods, useBillingPreview } from "@/hooks/use-billing"
import { useCreateExtraCharge, useDeleteExtraCharge } from "@/hooks/use-extra-charges"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { formatVnDate, formatVnd } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import { formatBillingPeriod, type InvoiceLine, type PreviewRoom } from "@/lib/types/billing"
import { extraChargeSchema, type ExtraChargeFormValues } from "@/lib/types/extra-charges"

function ExtraChargesBody() {
  const periodsQuery = useBillingPeriods({ page: 1, pageSize: 100 })
  const roomsQuery = useRooms({ pageSize: 100 })
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("")
  const [selectedRoomId, setSelectedRoomId] = useState<string>("")
  const [serverError, setServerError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<InvoiceLine | null>(null)

  // Chưa chọn kỳ thì lấy kỳ mới nhất của danh sách
  const periods = periodsQuery.data?.data ?? []
  const periodId = selectedPeriodId || periods[0]?.id || ""

  const previewQuery = useBillingPreview(periodId || null)
  const createMutation = useCreateExtraCharge(periodId)
  const deleteMutation = useDeleteExtraCharge(periodId)

  const form = useForm<ExtraChargeFormValues>({
    resolver: zodResolver(extraChargeSchema),
    defaultValues: { description: "", amount: "" },
  })

  const previewRoomMap = useMemo(() => {
    const map = new Map<string, PreviewRoom>()
    for (const r of previewQuery.data?.rooms ?? []) map.set(r.roomId, r)
    return map
  }, [previewQuery.data])

  // Chưa chọn phòng thì lấy phòng đầu tiên chưa phát hành của bản xem trước
  const previewRooms = previewQuery.data?.rooms ?? []
  const defaultRoomId =
    (previewRooms.find((r) => r.status !== "ALREADY_ISSUED") ?? previewRooms[0])?.roomId ?? ""
  const roomId = selectedRoomId || defaultRoomId

  const selectedPreview = roomId ? previewRoomMap.get(roomId) : undefined
  const isIssued = selectedPreview?.status === "ALREADY_ISSUED"

  const onSubmit = async (values: ExtraChargeFormValues) => {
    if (!periodId || !roomId) return
    setServerError(null)
    try {
      await createMutation.mutateAsync({
        roomId,
        description: values.description.trim(),
        amount: Number(values.amount),
      })
      setSelectedRoomId(roomId)
      form.reset({ description: "", amount: "" })
    } catch (err) {
      setServerError(errorMessage(err, "Không thể thêm khoản phát sinh"))
    }
  }

  const confirmDelete = () => {
    if (!deleteTarget?.extraChargeId) return
    deleteMutation.mutate(deleteTarget.extraChargeId, {
      onSuccess: () => setDeleteTarget(null),
    })
  }

  const roomOptions = useMemo(() => {
    if (roomsQuery.data?.data?.length) {
      return roomsQuery.data.data.map((r) => {
        const pv = previewRoomMap.get(r.id)
        const suffix =
          pv?.status === "ALREADY_ISSUED"
            ? "Đã phát hành"
            : r.status === "VACANT"
              ? "Phòng trống"
              : "Chưa phát hành"
        return { id: r.id, code: r.code, label: `Phòng ${r.code} · ${suffix}` }
      })
    }
    return (previewQuery.data?.rooms ?? []).map((r) => ({
      id: r.roomId,
      code: r.roomCode,
      label: `Phòng ${r.roomCode} · ${r.status === "ALREADY_ISSUED" ? "Đã phát hành" : "Chưa phát hành"}`,
    }))
  }, [roomsQuery.data, previewQuery.data, previewRoomMap])

  const selectedPeriod = periods.find((p) => p.id === periodId)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Khoản phát sinh</h1>
          <p className="text-sm text-muted-foreground">
            Khoản thu ngoài bảng giá trước khi phát hành hóa đơn kỳ.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <CalendarRange className="size-4 text-muted-foreground" aria-hidden />
          <Select
            value={periodId}
            onValueChange={(val) => {
              setSelectedPeriodId(val)
              setSelectedRoomId("")
              setServerError(null)
            }}
          >
            <SelectTrigger className="w-64" aria-label="Kỳ hóa đơn">
              <SelectValue placeholder="Chọn kỳ hóa đơn..." />
            </SelectTrigger>
            <SelectContent>
              {periods.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  Kỳ {formatBillingPeriod(p.period)} ({p.issuedInvoiceCount}/{p.eligibleRoomCount} đã
                  phát hành)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {periodsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : periodsQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(periodsQuery.error, "Không tải được danh sách kỳ hóa đơn")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => periodsQuery.refetch()}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      ) : !selectedPeriod ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarRange />
            </EmptyMedia>
            <EmptyTitle>Chưa có kỳ hóa đơn nào</EmptyTitle>
            <EmptyDescription>
              Kế toán cần lên lịch kỳ thu trước khi Quản lý thêm khoản phát sinh.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Form thêm khoản phát sinh (BIL-06) */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thêm khoản phát sinh</CardTitle>
              <CardDescription>
                Kỳ {formatBillingPeriod(selectedPeriod.period)} · Thu{" "}
                {formatVnDate(selectedPeriod.billingDate)} · Hạn {formatVnDate(selectedPeriod.dueDate)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                {serverError && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs">{serverError}</AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="extra-room">
                    Phòng áp dụng <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={roomId}
                    onValueChange={(val) => {
                      setSelectedRoomId(val)
                      setServerError(null)
                    }}
                  >
                    <SelectTrigger id="extra-room" className="w-full">
                      <SelectValue placeholder="Chọn phòng..." />
                    </SelectTrigger>
                    <SelectContent>
                      {roomOptions.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isIssued && (
                    <p className="text-xs text-muted-foreground">
                      Phòng đã phát hành hóa đơn kỳ {formatBillingPeriod(selectedPeriod.period)}. Muốn
                      sửa tiền, hãy lập phiếu điều chỉnh.
                    </p>
                  )}
                </div>

                {/* Phòng đã phát hành thì khóa phần nhập (BR-19) */}
                <fieldset disabled={isIssued} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="extra-desc">
                      Nội dung khoản phát sinh <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="extra-desc"
                      placeholder="Ví dụ: Sửa vòi nước, thay khóa cửa..."
                      aria-invalid={Boolean(form.formState.errors.description)}
                      {...form.register("description")}
                    />
                    {form.formState.errors.description && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.description.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="extra-amount">
                      Số tiền (đồng) <span className="text-destructive">*</span>
                    </Label>
                    <Controller
                      control={form.control}
                      name="amount"
                      render={({ field }) => (
                        <MoneyInput
                          id="extra-amount"
                          ref={field.ref}
                          value={field.value}
                          onBlur={field.onBlur}
                          onValueChange={field.onChange}
                          placeholder="Ví dụ: 150.000"
                          aria-invalid={Boolean(form.formState.errors.amount)}
                        />
                      )}
                    />
                    {form.formState.errors.amount && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.amount.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={!roomId || createMutation.isPending}
                  >
                    <Plus className="mr-1.5 size-4" />
                    {createMutation.isPending ? "Đang lưu..." : "Lưu khoản phát sinh"}
                  </Button>
                </fieldset>
              </form>
            </CardContent>
          </Card>

          {/* Xem trước hóa đơn của phòng, xóa khoản phát sinh ngay trên dòng (BIL-07) */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ReceiptText className="size-4" />
                  Xem trước hóa đơn {selectedPreview ? `· Phòng ${selectedPreview.roomCode}` : ""}
                </CardTitle>
                {selectedPreview && (
                  <CardDescription>
                    Chủ hợp đồng: {selectedPreview.primaryTenantName} · Tổng dự kiến:{" "}
                    <strong className="font-mono text-foreground">
                      {formatVnd(selectedPreview.totalAmount)}
                    </strong>
                  </CardDescription>
                )}
              </div>
              {selectedPreview && (
                <Badge
                  variant={
                    selectedPreview.status === "ALREADY_ISSUED"
                      ? "secondary"
                      : selectedPreview.status === "READY"
                        ? "default"
                        : "outline"
                  }
                >
                  {selectedPreview.status === "ALREADY_ISSUED"
                    ? "Đã phát hành"
                    : selectedPreview.status === "READY"
                      ? "Sẵn sàng phát hành"
                      : "Thiếu dữ liệu"}
                </Badge>
              )}
            </CardHeader>
            <CardContent>
              {previewQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : previewQuery.isError ? (
                <Alert variant="destructive">
                  <AlertDescription className="flex items-center justify-between gap-4">
                    <span>
                      {errorMessage(previewQuery.error, "Không tải được bản xem trước hóa đơn")}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => previewQuery.refetch()}
                    >
                      Thử lại
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : !selectedPreview ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyTitle>Phòng không thuộc diện lập hóa đơn kỳ này</EmptyTitle>
                    <EmptyDescription>
                      Chọn phòng đang có hợp đồng hiệu lực trong kỳ{" "}
                      {formatBillingPeriod(selectedPeriod.period)}.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Khoản thu</TableHead>
                        <TableHead>Loại</TableHead>
                        <TableHead className="text-right">Số lượng</TableHead>
                        <TableHead className="text-right">Thành tiền</TableHead>
                        <TableHead className="w-12">
                          <span className="sr-only">Thao tác</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedPreview.lines.map((line, idx) => (
                        <TableRow key={line.extraChargeId ?? `${line.description}-${idx}`}>
                          <TableCell className="font-medium">{line.description}</TableCell>
                          <TableCell>
                            <Badge
                              variant={line.calculationMethod === "MANUAL" ? "default" : "outline"}
                            >
                              {line.calculationMethod === "MANUAL" ? "Phát sinh" : "Theo kỳ"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {line.quantity} {line.unit}
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium">
                            {formatVnd(line.amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {line.extraChargeId && !isIssued && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => setDeleteTarget(line)}
                                aria-label={`Xóa khoản phát sinh ${line.description}`}
                                title="Xóa khoản phát sinh"
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !deleteMutation.isPending && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa khoản phát sinh?</AlertDialogTitle>
            <AlertDialogDescription>
              Khoản &quot;{deleteTarget?.description}&quot; ({formatVnd(deleteTarget?.amount ?? 0)})
              của phòng {selectedPreview?.roomCode} sẽ bị xóa khỏi kỳ{" "}
              {formatBillingPeriod(selectedPeriod?.period)}. Thao tác này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                // Giữ hộp thoại tới khi xóa xong để khóa nút, lỗi đã báo bằng toast
                event.preventDefault()
                confirmDelete()
              }}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xóa khoản phát sinh"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export function ExtraChargesClient() {
  return (
    <AuthGate
      breadcrumbs={[{ label: "Hóa đơn & Thu phí" }, { label: "Khoản phát sinh" }]}
      allow={(u) => hasAnyRole(u.roles, ["MANAGER"])}
    >
      {() => <ExtraChargesBody />}
    </AuthGate>
  )
}
