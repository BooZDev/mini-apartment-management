"use client"

import { RefreshCw, RotateCcw, Save } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { CreateReplacementDialog, canReplaceInPeriod } from "@/components/meter-readings/create-replacement-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useChargeTypes } from "@/hooks/use-charge-types"
import { useBillingPeriods, useMeterReadings, useSaveMeterReadings } from "@/hooks/use-meter-readings"
import { errorCode, errorMessage, errorStatus, fieldErrors } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import type { MeterReadingRow, MeterType } from "@/lib/types/meter-reading"

const BREADCRUMBS = [
  { label: "Quản lý vận hành" },
  { label: "Dịch vụ & Điện nước" },
  { label: "Ghi chỉ số điện nước" },
]

const MAX_READING = 2_000_000_000
type MeterReadingSaveItem = { roomId: string; meterType: MeterType; currentReading: number }
type PendingMeterReadingSave = {
  period: string
  roomId: string
  roomCode: string
  items: MeterReadingSaveItem[]
}

function periodLabel(period: string) {
  const [year, month] = period.split("-")
  return year && month ? `${month}/${year}` : period
}

function draftKey(period: string, roomId: string, meterType: MeterType) {
  return `${period}:${roomId}:${meterType}`
}

function meterLabel(type: MeterType) {
  return type === "ELECTRICITY" ? "Điện" : "Nước"
}

function meterUnit(type: MeterType) {
  return type === "ELECTRICITY" ? "kWh" : "m³"
}

export function MeterReadingsWorkspace() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => user.roles.includes("MANAGER")}>
      {() => <MeterReadingsContent />}
    </AuthGate>
  )
}

function MeterReadingsContent() {
  const periodsQuery = useBillingPeriods()
  const chargeTypesQuery = useChargeTypes(true)
  const saveMutation = useSaveMeterReadings()
  const [selectedPeriodValue, setSelectedPeriod] = useState("")
  const [selectedRoomValue, setSelectedRoomId] = useState("")
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState("")
  const [pendingSave, setPendingSave] = useState<PendingMeterReadingSave | null>(null)
  // Dòng điện hoặc nước đang lập phiếu thay công tơ (MTR-03)
  const [replacementRow, setReplacementRow] = useState<MeterReadingRow | null>(null)

  const selectedPeriod = selectedPeriodValue || periodsQuery.data?.[0]?.period || ""

  const readingsQuery = useMeterReadings(selectedPeriod || null)
  const rows = useMemo(() => readingsQuery.data ?? [], [readingsQuery.data])

  const rooms = useMemo(() => {
    const unique = new Map<string, string>()
    for (const row of rows) unique.set(row.roomId, row.roomCode)
    return Array.from(unique, ([roomId, roomCode]) => ({ roomId, roomCode }))
  }, [rows])

  const selectedRoomId = rooms.some((room) => room.roomId === selectedRoomValue)
    ? selectedRoomValue
    : rooms[0]?.roomId ?? ""

  const roomRows = rows.filter((row) => row.roomId === selectedRoomId)
  const selectedPeriodInfo = periodsQuery.data?.find((period) => period.period === selectedPeriod)
  const selectedRoomCode = rooms.find((room) => room.roomId === selectedRoomId)?.roomCode

  const chargePrices = useMemo(() => {
    const result = new Map<MeterType, { unitPrice: number; unit: string }>()
    for (const chargeType of chargeTypesQuery.data ?? []) {
      if (chargeType.meterType && chargeType.currentPrice) {
        result.set(chargeType.meterType, {
          unitPrice: chargeType.currentPrice.unitPrice,
          unit: chargeType.unit,
        })
      }
    }
    return result
  }, [chargeTypesQuery.data])

  const isSaving = saveMutation.isPending

  const changePeriod = (period: string) => {
    if (isSaving) return
    setSelectedPeriod(period)
    setSelectedRoomId("")
    setRowErrors({})
    setFormError("")
  }

  const changeRoom = (roomId: string) => {
    if (isSaving) return
    setSelectedRoomId(roomId)
    setRowErrors({})
    setFormError("")
  }

  const resetSelectedRoom = () => {
    setDraft((previous) => {
      const next = { ...previous }
      for (const row of roomRows) {
        next[draftKey(selectedPeriod, row.roomId, row.meterType)] =
          row.currentReading === null ? "" : String(row.currentReading)
      }
      return next
    })
    setRowErrors({})
    setFormError("")
  }

  const refresh = () => {
    if (isSaving) return
    void readingsQuery.refetch()
  }

  const previewConsumption = (row: MeterReadingRow) => {
    if (!row.previousReading) {
      if (row.previousReading === 0) {
        // A zero transfer reading is a valid starting meter point.
      } else {
        return null
      }
    }
    const key = draftKey(selectedPeriod, row.roomId, row.meterType)
    const value = draft[key] ?? (row.currentReading === null ? "" : String(row.currentReading))
    if (!value || !/^(0|[1-9]\d*)$/.test(value) || Number(value) > MAX_READING) return null
    const current = Number(value)
    if (row.replacement?.status === "APPROVED") {
      if (
        row.replacement.oldFinalReading < row.previousReading ||
        current < row.replacement.newStartReading
      ) return null
      return row.replacement.oldFinalReading - row.previousReading + current - row.replacement.newStartReading
    }
    if (current < row.previousReading) return null
    return current - row.previousReading
  }

  const save = () => {
    if (isSaving || !selectedPeriod || !selectedRoomId) return

    const errors: Record<string, string> = {}
    const payloadItems: MeterReadingSaveItem[] = []

    for (const row of roomRows) {
      const key = draftKey(selectedPeriod, row.roomId, row.meterType)
      if (row.isLocked) {
        continue
      }
      if (row.replacement?.status === "PENDING") {
        errors[key] = "Phiếu thay công tơ đang chờ Chủ nhà duyệt"
        continue
      }
      if (row.previousReading === null) {
        errors[key] = "Thiếu chỉ số cũ hoặc chỉ số bàn giao"
        continue
      }

      const value = draft[key] ?? (row.currentReading === null ? "" : String(row.currentReading))
      if (!value || !/^(0|[1-9]\d*)$/.test(value) || Number(value) > MAX_READING) {
        errors[key] = "Vui lòng nhập chỉ số hợp lệ (số nguyên không âm)!"
        continue
      }
      const current = Number(value)
      if (row.replacement?.status === "APPROVED") {
        if (row.replacement.oldFinalReading < row.previousReading) {
          errors[key] = `Chỉ số cuối công tơ cũ (${row.replacement.oldFinalReading}) nhỏ hơn chỉ số cũ (${row.previousReading})`
        } else if (current < row.replacement.newStartReading) {
          errors[key] = `Chỉ số mới không được nhỏ hơn chỉ số đầu công tơ mới (${row.replacement.newStartReading})`
        }
      } else if (current < row.previousReading) {
        errors[key] = "Chỉ số mới không được nhỏ hơn chỉ số cũ!"
      }
      if (!errors[key]) payloadItems.push({ roomId: row.roomId, meterType: row.meterType, currentReading: current })
    }

    if (Object.keys(errors).length > 0) {
      setRowErrors(errors)
      setFormError("")
      return
    }
    if (payloadItems.length === 0) {
      setFormError(roomRows.some((row) => row.isLocked)
        ? "Hóa đơn kỳ này đã phát hành, hãy dùng phiếu điều chỉnh"
        : "Không có dòng chỉ số có thể ghi.")
      return
    }

    setRowErrors({})
    setFormError("")
    setPendingSave({
      period: selectedPeriod,
      roomId: selectedRoomId,
      roomCode: selectedRoomCode ?? "",
      items: payloadItems,
    })
  }

  const confirmSave = () => {
    if (!pendingSave || isSaving) return

    saveMutation.mutate(
      { period: pendingSave.period, items: pendingSave.items },
      {
        onSuccess: (savedRows) => {
          setDraft((previous) => {
            const next = { ...previous }
            for (const row of savedRows) {
              if (row.roomId === pendingSave.roomId && row.period === pendingSave.period) {
                next[draftKey(pendingSave.period, row.roomId, row.meterType)] =
                  row.currentReading === null ? "" : String(row.currentReading)
              }
            }
            return next
          })
          setPendingSave(null)
          toast.success("Lưu chỉ số điện nước thành công!")
        },
        onError: (error) => {
          setPendingSave(null)
          const code = errorCode(error)
          const status = errorStatus(error)
          const details = fieldErrors(error)
          if (status === 403) {
            setFormError("Bạn không có quyền ghi chỉ số điện nước.")
          } else if (code === "METER_READING_LOCKED") {
            setFormError("Hóa đơn kỳ này đã phát hành, hãy dùng phiếu điều chỉnh")
            if (selectedPeriod === pendingSave.period) void readingsQuery.refetch()
          } else if (code === "PERIOD_NOT_FOUND") {
            setFormError("Kỳ hóa đơn không tồn tại")
          } else if (code === "ROOM_NOT_OCCUPIED") {
            setFormError("Phòng không có hợp đồng hiệu lực hoặc sắp hiệu lực")
          } else if (code === "READING_DECREASED") {
            setFormError("Chỉ số mới không được nhỏ hơn chỉ số cũ!")
          } else if (code === "PREVIOUS_READING_MISSING") {
            setFormError("Thiếu chỉ số cũ hoặc chỉ số bàn giao")
          } else if (code === "METER_REPLACEMENT_PENDING") {
            setFormError("Phiếu thay công tơ đang chờ Chủ nhà duyệt")
          } else if (!status) {
            setFormError(errorMessage(error, "Không kết nối được máy chủ, vui lòng thử lại"))
          } else {
            setFormError(errorMessage(error))
          }

          if (details.length > 0) {
            const mapped: Record<string, string> = {}
            for (const detail of details) {
              const match = /^items\[(\d+)\]\.currentReading$/.exec(detail.field)
              if (!match) continue
              const index = Number(match[1])
              const item = pendingSave.items[index]
              if (item) mapped[draftKey(pendingSave.period, item.roomId, item.meterType)] = detail.message
            }
            setRowErrors((previous) => ({ ...previous, ...mapped }))
          }
        },
      },
    )
  }

  const hasLockedRow = roomRows.some((row) => row.isLocked)
  const latestRecorded = roomRows
    .filter((row) => row.recordedAt)
    .sort((a, b) => String(b.recordedAt).localeCompare(String(a.recordedAt)))[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Ghi chỉ số điện nước</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ghi chỉ số điện, nước theo từng phòng và kỳ hóa đơn.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-4 pt-6 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div className="space-y-2">
            <Label htmlFor="meter-period">Kỳ hóa đơn</Label>
            {periodsQuery.isPending ? (
              <Skeleton className="h-8 w-full" />
            ) : (
              <Select value={selectedPeriod} onValueChange={changePeriod} disabled={isSaving || Boolean(pendingSave)}>
                <SelectTrigger id="meter-period" className="w-full">
                  <SelectValue placeholder="Chọn kỳ hóa đơn" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {(periodsQuery.data ?? []).map((period) => (
                    <SelectItem key={period.period} value={period.period}>
                      {periodLabel(period.period)}
                      {period.billingDate ? ` · Thu ${formatVnDate(period.billingDate)}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="meter-room">Phòng</Label>
            <Select value={selectedRoomId} onValueChange={changeRoom} disabled={isSaving || Boolean(pendingSave) || rooms.length === 0}>
              <SelectTrigger id="meter-room" className="w-full">
                <SelectValue placeholder="Chọn phòng" />
              </SelectTrigger>
              <SelectContent position="popper">
                {rooms.map((room) => (
                  <SelectItem key={room.roomId} value={room.roomId}>{room.roomCode}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button type="button" variant="outline" onClick={refresh} disabled={isSaving || Boolean(pendingSave)}>
            <RefreshCw className="size-4" />
            Làm mới
          </Button>
        </CardContent>
      </Card>

      {periodsQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(periodsQuery.error, "Không thể tải danh sách kỳ hóa đơn")}</span>
            <Button size="sm" variant="outline" onClick={() => void periodsQuery.refetch()}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      ) : !periodsQuery.isPending && periodsQuery.data?.length === 0 ? (
        <Alert>
          <AlertDescription>Chưa có kỳ hóa đơn nào được lên lịch.</AlertDescription>
        </Alert>
      ) : readingsQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{errorMessage(readingsQuery.error, "Không thể tải chỉ số điện nước")}</span>
            <Button size="sm" variant="outline" onClick={() => void readingsQuery.refetch()}>Thử lại</Button>
          </AlertDescription>
        </Alert>
      ) : readingsQuery.isPending && selectedPeriod ? (
        <Card><CardContent className="space-y-3 pt-6"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></CardContent></Card>
      ) : selectedPeriod && rooms.length === 0 ? (
        <Alert>
          <AlertDescription>Kỳ này không có phòng đủ điều kiện ghi chỉ số.</AlertDescription>
        </Alert>
      ) : roomRows.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between gap-3">
                <span>Bảng ghi chỉ số</span>
                {hasLockedRow ? <Badge variant="secondary">Đã phát hành</Badge> : <Badge>Chưa phát hành</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formError && (
                <Alert variant="destructive"><AlertDescription>{formError}</AlertDescription></Alert>
              )}
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Dịch vụ</TableHead>
                      <TableHead>Chỉ số cũ</TableHead>
                      <TableHead>Chỉ số mới</TableHead>
                      <TableHead>Tiêu thụ</TableHead>
                      <TableHead>Đơn giá</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roomRows.map((row) => {
                      const key = draftKey(selectedPeriod, row.roomId, row.meterType)
                      const price = chargePrices.get(row.meterType)
                      const preview = previewConsumption(row)
                      const blockedReason =
                        row.isLocked
                          ? "Hóa đơn kỳ này đã phát hành"
                          : row.replacement?.status === "PENDING"
                            ? "Phiếu thay công tơ đang chờ duyệt"
                            : row.previousReading === null
                              ? "Thiếu chỉ số cũ hoặc chỉ số bàn giao"
                              : null
                      return (
                        <TableRow key={`${row.roomId}-${row.meterType}`}>
                          <TableCell className="min-w-28">
                            <div className="font-medium">{meterLabel(row.meterType)}</div>
                            <div className="text-xs text-muted-foreground">{meterUnit(row.meterType)}</div>
                            {!row.isLocked && !row.replacement && canReplaceInPeriod(row.period) && (
                              <Button
                                type="button"
                                variant="link"
                                size="sm"
                                className="h-auto px-0 text-xs"
                                aria-label={`Thay công tơ ${meterLabel(row.meterType)}`}
                                disabled={isSaving || Boolean(pendingSave)}
                                onClick={() => { setFormError(""); setReplacementRow(row) }}
                              >
                                Thay công tơ
                              </Button>
                            )}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {row.previousReading === null ? EMPTY : row.previousReading}
                          </TableCell>
                          <TableCell className="min-w-36">
                            <Input
                              inputMode="numeric"
                              aria-label={`Chỉ số mới ${meterLabel(row.meterType)}`}
                              value={draft[key] ?? (row.currentReading === null ? "" : String(row.currentReading))}
                              disabled={isSaving || Boolean(blockedReason)}
                              aria-invalid={Boolean(rowErrors[key])}
                              onChange={(event) => {
                                setDraft((previous) => ({ ...previous, [key]: event.target.value }))
                                setRowErrors((previous) => ({ ...previous, [key]: "" }))
                              }}
                            />
                            {(rowErrors[key] || blockedReason) && (
                              <p className="mt-1 text-xs whitespace-normal text-destructive">{rowErrors[key] || blockedReason}</p>
                            )}
                            {row.replacement?.status === "APPROVED" && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                Mốc công tơ mới: {row.replacement.newStartReading}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="min-w-24 whitespace-nowrap tabular-nums">
                            {preview === null ? EMPTY : `${preview} ${meterUnit(row.meterType)}`}
                          </TableCell>
                          <TableCell className="min-w-28 whitespace-nowrap">
                            {price ? `${formatVnd(price.unitPrice)} / ${price.unit}` : EMPTY}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>Ngày ghi nhận thực tế:</span>
                  <span className="font-medium text-foreground">
                    {latestRecorded?.recordedAt
                      ? formatVnDateTime(latestRecorded.recordedAt)
                      : "Chưa ghi nhận"}
                  </span>
                  {latestRecorded?.recordedBy && (
                    <span className="text-xs">· Người ghi: {latestRecorded.recordedBy.fullName}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={resetSelectedRoom} disabled={isSaving || Boolean(pendingSave)}>
                    <RotateCcw className="size-4" />
                    Hủy bỏ
                  </Button>
                  <Button type="button" onClick={save} disabled={isSaving || Boolean(pendingSave) || hasLockedRow}>
                    <Save className="size-4" />
                    {isSaving ? "Đang lưu..." : "Lưu chỉ số điện nước"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Thông tin phòng</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-[90px_1fr] gap-2">
                <span className="text-muted-foreground">Phòng</span>
                <span className="font-medium">{selectedRoomCode ?? EMPTY}</span>
                <span className="text-muted-foreground">Kỳ</span>
                <span className="font-medium">{selectedPeriod ? periodLabel(selectedPeriod) : EMPTY}</span>
                <span className="text-muted-foreground">Ngày thu</span>
                <span>{selectedPeriodInfo ? formatVnDate(selectedPeriodInfo.billingDate) : EMPTY}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
      {replacementRow && (
        <CreateReplacementDialog row={replacementRow} onClose={() => setReplacementRow(null)} onConflict={setFormError} />
      )}
      <AlertDialog
        open={Boolean(pendingSave)}
        onOpenChange={(open) => {
          if (!open && !isSaving) setPendingSave(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận chỉ số</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn đã chắc chắn về chỉ số hiện tại chưa?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Kiểm tra lại</AlertDialogCancel>
            <Button type="button" onClick={confirmSave} disabled={isSaving}>
              {isSaving ? "Đang lưu..." : "Xác nhận lưu"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
