"use client"

import { AlertCircle, ArrowLeft, Check, Clock3, UserRound, Wrench, X } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { MAINTENANCE_ACTIONS, MaintenanceStatusDialog } from "@/components/tenant-requests/maintenance-status-dialog"
import { RequestStatusBadge } from "@/components/tenant-requests/request-status-badge"
import { useApproveTenantRequest, useRejectTenantRequest, useTenantRequest } from "@/hooks/use-tenant-requests"
import { useRoomOccupants } from "@/hooks/use-occupants"
import { errorCode, errorMessage, errorStatus } from "@/lib/api"
import { EMPTY, formatVnDate, formatVnDateTime } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import {
  GENDER_LABELS,
  RESIDENCE_STATUS_LABELS,
  type Gender,
  type OccupantFullSummary,
  type ResidenceRegistrationStatus,
} from "@/lib/types/occupants"
import {
  MAINTENANCE_TRANSITIONS,
  OCCUPANT_CHANGE_ACTION_LABELS,
  TENANT_REQUEST_TYPE_LABELS,
  type MaintenanceTargetStatus,
} from "@/lib/types/tenant-requests"

const BREADCRUMBS = [{ label: "Quản lý vận hành" }, { label: "Yêu cầu cần xử lý", href: "/requests" }, { label: "Chi tiết yêu cầu" }]

// Tên trường người ở trong đề xuất (theo DTO người ở của API)
const PROPOSED_FIELD_LABELS: Record<string, string> = {
  fullName: "Họ và tên",
  dateOfBirth: "Ngày sinh",
  gender: "Giới tính",
  hometown: "Quê quán",
  idNumber: "Số CCCD",
  relationshipToPrimary: "Quan hệ",
  phone: "Điện thoại",
  email: "Email",
  moveInDate: "Ngày chuyển đến",
  residenceRegistrationStatus: "Tạm trú",
  note: "Ghi chú",
}

function formatProposedValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return EMPTY
  if (key === "dateOfBirth" || key === "moveInDate") return formatVnDate(String(value))
  if (key === "gender") return GENDER_LABELS[value as Gender] ?? String(value)
  if (key === "residenceRegistrationStatus") return RESIDENCE_STATUS_LABELS[value as ResidenceRegistrationStatus] ?? String(value)
  return String(value)
}

export function ManagerRequestDetailClient({ requestId }: { requestId: string }) {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["MANAGER"])}>
      {() => <ManagerRequestDetailContent requestId={requestId} />}
    </AuthGate>
  )
}

function ManagerRequestDetailContent({ requestId }: { requestId: string }) {
  const query = useTenantRequest(requestId)
  const request = query.data
  const isOccupantChange = request?.type === "OCCUPANT_CHANGE"
  // Chỉ yêu cầu thay đổi người ở mới cần đối chiếu danh sách người ở của phòng
  const occupantsQuery = useRoomOccupants(request?.roomId ?? null, true, isOccupantChange)
  const approveMutation = useApproveTenantRequest()
  const rejectMutation = useRejectTenantRequest()
  const [statusTarget, setStatusTarget] = useState<MaintenanceTargetStatus | null>(null)
  const [decision, setDecision] = useState<"approve" | "reject" | null>(null)
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const closeDecision = () => {
    if (approveMutation.isPending || rejectMutation.isPending) return
    setDecision(null)
    setNote("")
    setNoteError(null)
  }

  const handleDecision = () => {
    if (!request) return
    setActionError(null)
    if (decision === "reject" && !note.trim()) {
      setNoteError("Cần ghi lý do từ chối")
      return
    }
    setNoteError(null)
    const onError = (error: unknown) => {
      const code = errorCode(error)
      if (code === "PRIMARY_TENANT_CANNOT_MOVE_OUT") setActionError("Người đứng tên rời đi thì cần kết thúc hợp đồng")
      else if (code === "REQUEST_ALREADY_PROCESSED" || errorStatus(error) === 409) {
        setActionError("Yêu cầu đã được xử lý")
        query.refetch()
      } else if (code === "TENANT_READ_ONLY") setActionError("Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem")
      else if (code === "OCCUPANT_ALREADY_MOVED_OUT") setActionError("Người ở này đã rời đi")
      else setActionError(errorMessage(error, "Không xử lý được yêu cầu"))
    }
    if (decision === "approve") {
      approveMutation.mutate({ requestId: request.id, responseNote: note.trim() || undefined }, {
        onSuccess: () => {
          toast.success("Đã duyệt yêu cầu")
          setDecision(null)
          setNote("")
          void query.refetch()
          void occupantsQuery.refetch()
        },
        onError,
      })
    } else {
      rejectMutation.mutate({ requestId: request.id, responseNote: note.trim() }, {
        onSuccess: () => {
          toast.success("Đã từ chối yêu cầu")
          setDecision(null)
          setNote("")
          void query.refetch()
        },
        onError,
      })
    }
  }

  if (query.isPending) return <div className="space-y-4"><Skeleton className="h-10 w-72" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"><Skeleton className="h-96" /><Skeleton className="h-64" /></div></div>
  if (query.isError || !request) return <Alert variant="destructive"><AlertDescription className="flex items-center justify-between gap-3"><span>{errorMessage(query.error, "Không tải được chi tiết yêu cầu")}</span><Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>Thử lại</Button></AlertDescription></Alert>

  const change = request.occupantChange
  const occupants = (occupantsQuery.data ?? []) as OccupantFullSummary[]
  const target = change?.occupantId ? occupants.find((item) => item.id === change.occupantId) : null
  const targetMovedOut = target?.moveOutDate ? true : false

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button asChild type="button" variant="ghost" size="sm" className="-ml-2 mb-1"><Link href="/requests"><ArrowLeft className="size-4" />Quay lại danh sách</Link></Button>
          <h1 className="text-2xl font-semibold tracking-tight">Chi tiết yêu cầu</h1>
          <p className="mt-1 font-mono text-xs text-muted-foreground" title={request.id}>{request.id}</p>
        </div>
        <RequestStatusBadge type={request.type} status={request.status} />
      </div>

      {actionError && <Alert variant="destructive"><AlertCircle className="size-4" /><AlertDescription>{actionError}</AlertDescription></Alert>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader><CardTitle>{isOccupantChange ? "Thông tin đề xuất" : "Thông tin yêu cầu"}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!isOccupantChange && <Badge variant="secondary">{TENANT_REQUEST_TYPE_LABELS[request.type] ?? request.type}</Badge>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0"><p className="text-xs text-muted-foreground">Tiêu đề</p><p className="wrap-break-word font-medium">{request.title}</p></div>
              <div><p className="text-xs text-muted-foreground">Phòng / hợp đồng</p><p className="font-medium">{request.roomCode} / {request.contractId.slice(0, 8)}</p></div>
              <div><p className="text-xs text-muted-foreground">Người gửi</p><p>{request.submittedBy.fullName}</p></div>
              <div><p className="text-xs text-muted-foreground">Ngày gửi</p><p>{formatVnDateTime(request.submittedAt)}</p></div>
            </div>
            {request.description && <div className="rounded-lg border bg-muted/30 p-3"><p className="text-xs text-muted-foreground">Mô tả</p><p className="mt-1 whitespace-pre-wrap wrap-break-word">{request.description}</p></div>}
            {!isOccupantChange && !request.description && <p className="text-sm text-muted-foreground">Người thuê không ghi mô tả.</p>}

            {change?.action === "ADD" && (
              <div className="space-y-2">
                <Badge variant="secondary">{OCCUPANT_CHANGE_ACTION_LABELS.ADD}</Badge>
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(change.proposedData ?? {}).map(([key, value]) => (
                    <div key={key} className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">{PROPOSED_FIELD_LABELS[key] ?? key}</p>
                      <p className="mt-1 font-medium">{formatProposedValue(key, value)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {change?.action === "MOVE_OUT" && (
              <div className="space-y-2"><Badge variant="secondary">{OCCUPANT_CHANGE_ACTION_LABELS.MOVE_OUT}</Badge><div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Người ở</p><p className="mt-1 font-medium">{target?.fullName ?? change.occupantId}</p></div>
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Ngày rời đi</p><p className="mt-1 font-medium">{formatVnDate(change.moveOutDate)}</p></div>
              </div></div>
            )}
            {change?.action === "UPDATE" && (
              <div className="space-y-2"><Badge variant="secondary">{OCCUPANT_CHANGE_ACTION_LABELS.UPDATE}</Badge><div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Người ở</p><p className="mt-1 font-medium">{target?.fullName ?? change.occupantId}</p></div>
                {Object.entries(change.proposedData ?? {}).map(([key, value]) => (
                  <div key={key} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{PROPOSED_FIELD_LABELS[key] ?? key}</p><p className="mt-1 font-medium">{formatProposedValue(key, value)}</p></div>
                ))}
              </div></div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          {isOccupantChange && <Card>
            <CardHeader><CardTitle>Đối chiếu phòng & người ở</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2"><UserRound className="size-4 text-muted-foreground" /><p className="text-sm">Phòng <strong>{request.roomCode}</strong></p></div>
              {occupantsQuery.isPending ? <Skeleton className="h-20 w-full" /> : occupantsQuery.isError ? (
                <Alert><AlertDescription>Không tải được danh sách người ở để đối chiếu.</AlertDescription></Alert>
              ) : change?.occupantId ? (
                target ? (
                  <div className="rounded-lg border p-3">
                    <p className="font-medium">{target.fullName}</p>
                    <p className="text-xs text-muted-foreground">{target.isPrimary ? "Người đứng tên" : "Người ở cùng"} · {targetMovedOut ? "Đã rời đi" : "Đang ở"}</p>
                  </div>
                ) : <Alert><AlertDescription>Không tìm thấy người ở này trong danh sách hiện tại của phòng. Có thể người đó đã rời đi.</AlertDescription></Alert>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {request.status === "APPROVED"
                    ? "Đã thêm người ở mới vào danh sách của phòng."
                    : request.status === "REJECTED"
                      ? "Đề xuất đã bị từ chối, danh sách người ở không thay đổi."
                      : "Đề xuất thêm người ở mới; danh sách hiện tại chưa thay đổi."}
                </p>
              )}
            </CardContent>
          </Card>}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Clock3 className="size-4" />Mốc xử lý</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p><span className="text-muted-foreground">Gửi:</span> {formatVnDateTime(request.submittedAt)}</p>
              <p><span className="text-muted-foreground">Người xử lý:</span> {request.handledBy?.fullName ?? "-"}</p>
              <p><span className="text-muted-foreground">Thời điểm:</span> {formatVnDateTime(request.handledAt)}</p>
              {request.responseNote && <p className="whitespace-pre-wrap wrap-break-word rounded-lg border bg-muted/30 p-3"><span className="text-muted-foreground">Phản hồi:</span> {request.responseNote}</p>}
            </CardContent>
          </Card>

          {!isOccupantChange && (MAINTENANCE_TRANSITIONS[request.status]?.length ?? 0) > 0 && (
            <div className="flex gap-2">
              {MAINTENANCE_TRANSITIONS[request.status]!.map((target) => (
                <Button
                  key={target}
                  type="button"
                  variant={target === "REJECTED" ? "outline" : "default"}
                  className="flex-1"
                  onClick={() => { setActionError(null); setStatusTarget(target) }}
                >
                  {target === "REJECTED" ? <X className="size-4" /> : target === "DONE" ? <Check className="size-4" /> : <Wrench className="size-4" />}
                  {MAINTENANCE_ACTIONS[target].label}
                </Button>
              ))}
            </div>
          )}

          {isOccupantChange && request.status === "PENDING" && (
            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1" onClick={() => { setDecision("reject"); setNote(""); setNoteError(null) }}><X className="size-4" />Từ chối</Button>
              <Button type="button" className="flex-1" onClick={() => { setDecision("approve"); setNote(""); setNoteError(null) }}><Check className="size-4" />Duyệt</Button>
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={decision !== null} onOpenChange={(open) => !open && closeDecision()}>
        <AlertDialogContent className="max-h-[90vh] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{decision === "approve" ? "Duyệt yêu cầu thay đổi người ở?" : "Từ chối yêu cầu?"}</AlertDialogTitle>
            <AlertDialogDescription>{decision === "approve" ? "Sau khi duyệt, thay đổi được áp dụng ngay vào danh sách người ở của phòng." : "Nhập lý do để người thuê biết cần gửi lại đề xuất."}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="request-decision-note">{decision === "approve" ? "Phản hồi (không bắt buộc)" : "Lý do từ chối *"}</Label>
            <Textarea id="request-decision-note" rows={3} maxLength={500} value={note} onChange={(event) => { setNote(event.target.value); if (noteError) setNoteError(null) }} aria-invalid={Boolean(noteError)} />
            {noteError && <p className="text-xs font-medium text-destructive">{noteError}</p>}
          </div>
          {(approveMutation.isError || rejectMutation.isError) && !actionError && <Alert variant="destructive"><AlertDescription>{errorMessage(decision === "approve" ? approveMutation.error : rejectMutation.error, "Không xử lý được yêu cầu")}</AlertDescription></Alert>}
          {actionError && <Alert variant="destructive"><AlertDescription>{actionError}</AlertDescription></Alert>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={approveMutation.isPending || rejectMutation.isPending}>Đóng</AlertDialogCancel>
            <Button type="button" onClick={handleDecision} disabled={approveMutation.isPending || rejectMutation.isPending}>
              {approveMutation.isPending || rejectMutation.isPending ? "Đang xử lý..." : decision === "approve" ? "Duyệt" : "Từ chối"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {!isOccupantChange && (
        <MaintenanceStatusDialog
          request={request}
          target={statusTarget}
          onClose={() => setStatusTarget(null)}
          onConflict={(message) => { setActionError(message); void query.refetch() }}
        />
      )}
    </div>
  )
}
