"use client"

import { ChevronLeft, ChevronRight, Eye, FileX2, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { RequestStatusBadge } from "@/components/tenant-requests/request-status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRooms } from "@/hooks/use-rooms"
import { useTenantRequests } from "@/hooks/use-tenant-requests"
import { errorMessage } from "@/lib/api"
import { formatVnDateTime } from "@/lib/format"
import { hasAnyRole } from "@/lib/types/auth"
import {
  OCCUPANT_CHANGE_ACTION_LABELS,
  REQUEST_STATUSES_BY_TYPE,
  TENANT_REQUEST_TYPE_LABELS,
  requestStatusLabel,
  type TenantRequestStatus,
  type TenantRequestType,
} from "@/lib/types/tenant-requests"

const BREADCRUMBS = [{ label: "Quản lý vận hành" }, { label: "Yêu cầu cần xử lý" }]
const ALL = "ALL"
const TYPES = Object.keys(TENANT_REQUEST_TYPE_LABELS) as TenantRequestType[]

/** Trạng thái lọc được theo loại đang chọn; tất cả loại thì gộp hai vòng đời, "Từ chối" chỉ một dòng. */
function statusOptions(type: TenantRequestType | typeof ALL): { value: TenantRequestStatus; label: string }[] {
  if (type !== ALL) return REQUEST_STATUSES_BY_TYPE[type].map((value) => ({ value, label: requestStatusLabel(type, value) }))
  const merged = [...REQUEST_STATUSES_BY_TYPE.OCCUPANT_CHANGE, ...REQUEST_STATUSES_BY_TYPE.MAINTENANCE]
  return [...new Set(merged)].map((value) => ({ value, label: requestStatusLabel(null, value) }))
}

export function ManagerRequestsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["MANAGER"])}>
      {() => <ManagerRequestsContent />}
    </AuthGate>
  )
}

function ManagerRequestsContent() {
  const [type, setType] = useState<TenantRequestType | typeof ALL>(ALL)
  const [status, setStatus] = useState<string>(ALL)
  const [roomId, setRoomId] = useState(ALL)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)

  const changeType = (value: TenantRequestType | typeof ALL) => {
    setType(value)
    // Trạng thái đang chọn không thuộc vòng đời của loại mới thì bỏ lọc trạng thái
    if (status !== ALL && !statusOptions(value).some((opt) => opt.value === status)) setStatus(ALL)
    setPage(1)
  }

  const roomsQuery = useRooms({ page: 1, pageSize: 100, sort: "code" })
  const query = useTenantRequests({
    type: type === ALL ? undefined : type,
    status: status === ALL ? undefined : (status as TenantRequestStatus),
    roomId: roomId === ALL ? undefined : roomId,
    page,
    pageSize,
  })
  const requests = query.data?.data ?? []
  const meta = query.data?.meta

  if (page > 1 && query.isSuccess && !query.isFetching && requests.length === 0) setPage(page - 1)

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Yêu cầu cần xử lý</h1>
        <p className="text-sm text-muted-foreground">Đề xuất thay đổi người ở và yêu cầu sửa chữa, phản ánh của người thuê.</p>
      </div>

      <div className="rounded-2xl border bg-card p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end lg:grid-cols-[220px_220px_220px_auto]">
          <div className="space-y-1.5">
            <Label htmlFor="request-type">Loại yêu cầu</Label>
            <Select value={type} onValueChange={(value) => changeType(value as TenantRequestType | typeof ALL)}>
              <SelectTrigger id="request-type" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả loại</SelectItem>
                {TYPES.map((value) => <SelectItem key={value} value={value}>{TENANT_REQUEST_TYPE_LABELS[value]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="request-status">Trạng thái</Label>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1) }}>
              <SelectTrigger id="request-status" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả trạng thái</SelectItem>
                {statusOptions(type).map((opt) => <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="request-room">Phòng</Label>
            <Select value={roomId} onValueChange={(value) => { setRoomId(value); setPage(1) }}>
              <SelectTrigger id="request-room" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Tất cả phòng</SelectItem>
                {(roomsQuery.data?.data ?? []).map((room) => <SelectItem key={room.id} value={room.id}>{room.code}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" className="gap-2" onClick={() => { setType(ALL); setStatus(ALL); setRoomId(ALL); setPage(1) }}>
            <RotateCcw className="size-4" />Đặt lại
          </Button>
        </div>
      </div>

      {query.isError && (
        <Alert variant="destructive"><AlertDescription className="flex items-center justify-between gap-3">
          <span>{errorMessage(query.error, "Không tải được danh sách yêu cầu")}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => query.refetch()}>Thử lại</Button>
        </AlertDescription></Alert>
      )}

      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow className="bg-muted/40">
              <TableHead>Mã yêu cầu</TableHead><TableHead>Phòng</TableHead><TableHead>Tiêu đề</TableHead><TableHead>Người gửi</TableHead><TableHead>Ngày gửi</TableHead><TableHead>Trạng thái</TableHead><TableHead>Người xử lý</TableHead><TableHead className="text-right">Chi tiết</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {query.isPending ? Array.from({ length: 4 }).map((_, index) => <TableRow key={index}><TableCell colSpan={8}><Skeleton className="h-8 w-full" /></TableCell></TableRow>) :
                query.isError ? <TableRow><TableCell colSpan={8} className="h-24 text-center text-sm text-muted-foreground">Chưa tải được danh sách. Bấm Thử lại ở trên.</TableCell></TableRow> :
                  requests.length === 0 ? <TableRow><TableCell colSpan={8} className="h-40 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2"><FileX2 className="size-8 text-muted-foreground/60" /><p className="text-sm font-medium">Không có yêu cầu phù hợp</p></div>
                  </TableCell></TableRow> :
                    requests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="font-mono text-xs" title={request.id}>{request.id.slice(0, 8)}</TableCell>
                        <TableCell className="font-medium">{request.roomCode}</TableCell>
                        <TableCell className="min-w-48">
                          <p className="font-medium">{request.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {request.occupantChange ? OCCUPANT_CHANGE_ACTION_LABELS[request.occupantChange.action] : TENANT_REQUEST_TYPE_LABELS[request.type] ?? request.type}
                          </p>
                        </TableCell>
                        <TableCell>{request.submittedBy.fullName}</TableCell>
                        <TableCell className="tabular-nums">{formatVnDateTime(request.submittedAt)}</TableCell>
                        <TableCell><RequestStatusBadge type={request.type} status={request.status} /></TableCell>
                        <TableCell>{request.handledBy?.fullName ?? "-"}</TableCell>
                        <TableCell className="text-right"><Button asChild type="button" variant="outline" size="sm"><Link href={`/requests/${request.id}`}><Eye className="size-4" />Chi tiết</Link></Button></TableCell>
                      </TableRow>
                    ))}
            </TableBody>
          </Table>
        </div>
        {meta && meta.totalItems > 0 && (
          <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <span>Tổng <strong className="text-foreground">{meta.totalItems}</strong> · Trang <strong className="text-foreground">{meta.page}</strong> / {meta.totalPages}</span>
            <div className="flex items-center gap-2">
              <Select value={String(pageSize)} onValueChange={(value) => { setPageSize(Number(value)); setPage(1) }}>
                <SelectTrigger className="h-8 w-[110px]" aria-label="Số yêu cầu mỗi trang"><SelectValue /></SelectTrigger>
                <SelectContent>{[10, 20, 50].map((size) => <SelectItem key={size} value={String(size)}>{size} / trang</SelectItem>)}</SelectContent>
              </Select>
              <Button type="button" variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="size-4" /></Button>
              <Button type="button" variant="outline" size="icon" className="size-8" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="size-4" /></Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
