"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, CalendarRange, Plus, ReceiptText, Trash2 } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  useCreateExtraCharge,
  useDeleteExtraCharge,
  useExtraChargePeriods,
  useExtraChargePreview,
} from "@/hooks/use-extra-charges"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { formatVnDate, formatVnd } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import {
  extraChargeSchema,
  type CreatedExtraCharge,
  type ExtraChargeFormValues,
  type PreviewRoom,
} from "@/lib/types/extra-charges"

function ExtraChargesBody() {
  const periodsQuery = useExtraChargePeriods(true)
  const roomsQuery = useRooms({ pageSize: 100 })
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("")
  const [selectedRoomId, setSelectedRoomId] = useState<string>("")
  const [serverError, setServerError] = useState<string | null>(null)
  // Lưu tạm các khoản phát sinh vừa tạo trong phiên để hỗ trợ xóa trực tiếp (BIL-07)
  const [createdSessionItems, setCreatedSessionItems] = useState<
    Record<string, CreatedExtraCharge[]>
  >({})

  useEffect(() => {
    if (!selectedPeriodId && periodsQuery.data && periodsQuery.data.length > 0) {
      setSelectedPeriodId(periodsQuery.data[0].id)
    }
  }, [selectedPeriodId, periodsQuery.data])

  const previewQuery = useExtraChargePreview(selectedPeriodId || null, Boolean(selectedPeriodId))
  const createMutation = useCreateExtraCharge(selectedPeriodId)
  const deleteMutation = useDeleteExtraCharge(selectedPeriodId)

  const form = useForm<ExtraChargeFormValues>({
    resolver: zodResolver(extraChargeSchema),
    defaultValues: { roomId: "", description: "", amount: "" },
  })

  useEffect(() => {
    if (!selectedRoomId && previewQuery.data?.rooms?.length) {
      const notIssued = previewQuery.data.rooms.find((r) => r.status !== "ALREADY_ISSUED")
      const fallback = notIssued ?? previewQuery.data.rooms[0]
      setSelectedRoomId(fallback.roomId)
      form.setValue("roomId", fallback.roomId)
    }
  }, [selectedRoomId, previewQuery.data, form])

  const previewRoomMap = useMemo(() => {
    const map = new Map<string, PreviewRoom>()
    for (const r of previewQuery.data?.rooms ?? []) map.set(r.roomId, r)
    return map
  }, [previewQuery.data])

  const selectedPreview = selectedRoomId ? previewRoomMap.get(selectedRoomId) : undefined
  const isIssued = selectedPreview?.status === "ALREADY_ISSUED"
  const sessionExtras = createdSessionItems[selectedPeriodId] ?? []

  const onSubmit = async (values: ExtraChargeFormValues) => {
    if (!selectedPeriodId) return
    setServerError(null)
    try {
      const created = await createMutation.mutateAsync({
        roomId: values.roomId,
        description: values.description.trim(),
        amount: Number(values.amount),
      })
      setCreatedSessionItems((prev) => ({
        ...prev,
        [selectedPeriodId]: [created, ...(prev[selectedPeriodId] ?? [])],
      }))
      form.reset({ roomId: values.roomId, description: "", amount: "" })
    } catch (err) {
      setServerError(errorMessage(err, "Không thể thêm khoản phát sinh"))
    }
  }

  const handleDelete = async (extraId: string) => {
    if (!selectedPeriodId) return
    setServerError(null)
    try {
      await deleteMutation.mutateAsync(extraId)
      setCreatedSessionItems((prev) => ({
        ...prev,
        [selectedPeriodId]: (prev[selectedPeriodId] ?? []).filter((x) => x.id !== extraId),
      }))
    } catch (err) {
      setServerError(errorMessage(err, "Không thể xóa khoản phát sinh"))
    }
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

  const selectedPeriod = periodsQuery.data?.find((p) => p.id === selectedPeriodId)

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
          <CalendarRange className="size-4 text-muted-foreground" />
          <Select
            value={selectedPeriodId}
            onValueChange={(val) => {
              setSelectedPeriodId(val)
              setSelectedRoomId("")
              setServerError(null)
            }}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Chọn kỳ hóa đơn..." />
            </SelectTrigger>
            <SelectContent>
              {(periodsQuery.data ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  Kỳ {p.period} ({p.issuedInvoiceCount}/{p.eligibleRoomCount} đã phát hành)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {periodsQuery.isLoading ? (
        <Skeleton className="h-64 w-full" />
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
                Kỳ {selectedPeriod.period} · Thu {formatVnDate(selectedPeriod.billingDate)} · Hạn{" "}
                {formatVnDate(selectedPeriod.dueDate)}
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
                  <Label>
                    Phòng áp dụng <span className="text-destructive">*</span>
                  </Label>
                  <Select
                    value={selectedRoomId}
                    onValueChange={(val) => {
                      setSelectedRoomId(val)
                      form.setValue("roomId", val, { shouldValidate: true })
                      setServerError(null)
                    }}
                  >
                    <SelectTrigger className="w-full">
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
                  {form.formState.errors.roomId && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.roomId.message}
                    </p>
                  )}
                </div>

                {isIssued && (
                  <Alert>
                    <AlertCircle className="size-4" />
                    <AlertDescription className="text-xs">
                      Phòng đã phát hành hóa đơn kỳ {selectedPeriod.period}. Vui lòng dùng Phiếu
                      điều chỉnh để sửa tiền.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="extra-desc">
                    Nội dung khoản phát sinh <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="extra-desc"
                    placeholder="VD: Sửa vòi nước, thay khóa cửa..."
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
                  <Input
                    id="extra-amount"
                    inputMode="numeric"
                    className="font-mono"
                    placeholder="VD: 150000"
                    aria-invalid={Boolean(form.formState.errors.amount)}
                    {...form.register("amount")}
                  />
                  {form.formState.errors.amount && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.amount.message}
                    </p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  <Plus className="mr-1.5 size-4" />
                  {createMutation.isPending ? "Đang lưu..." : "Lưu khoản phát sinh"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Xem trước hóa đơn phòng & danh sách khoản phát sinh */}
          <div className="space-y-5 lg:col-span-2">
            <Card>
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
                ) : !selectedPreview ? (
                  <Empty className="border">
                    <EmptyHeader>
                      <EmptyTitle>Phòng không thuộc diện lập hóa đơn kỳ này</EmptyTitle>
                      <EmptyDescription>
                        Chọn phòng đang có hợp đồng hiệu lực trong kỳ {selectedPeriod.period}.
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
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedPreview.lines.map((line, idx) => (
                          <TableRow key={`${line.description}-${idx}`}>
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
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {sessionExtras.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Khoản phát sinh vừa thêm (có thể xóa)</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Phòng</TableHead>
                          <TableHead>Nội dung</TableHead>
                          <TableHead className="text-right">Số tiền</TableHead>
                          <TableHead className="text-right">Thao tác</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sessionExtras.map((item) => {
                          const roomCode = previewRoomMap.get(item.roomId)?.roomCode ?? item.roomId
                          return (
                            <TableRow key={item.id}>
                              <TableCell className="font-semibold">{roomCode}</TableCell>
                              <TableCell>{item.description}</TableCell>
                              <TableCell className="text-right font-mono">
                                {formatVnd(item.amount)}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  disabled={deleteMutation.isPending}
                                  onClick={() => handleDelete(item.id)}
                                  title="Xóa khoản phát sinh"
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function ExtraChargesClient() {
  return (
    <AuthGate
      breadcrumbs={[{ label: "Quản lý vận hành" }, { label: "Khoản phát sinh" }]}
      allow={(u) => hasAnyRole(u.roles, ["MANAGER"])}
    >
      {() => <ExtraChargesBody />}
    </AuthGate>
  )
}
