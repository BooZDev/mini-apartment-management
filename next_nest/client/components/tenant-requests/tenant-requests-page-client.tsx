"use client"

import { AlertCircle, Building2, ChevronLeft, ChevronRight, FilePlus2, History } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DateInput } from "@/components/ui/date-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useMyTenantRequests, useCreateTenantRequest } from "@/hooks/use-tenant-requests"
import { useTenantRoom } from "@/hooks/use-occupants"
import { useMyContract } from "@/hooks/use-contracts"
import { RequestStatusBadge } from "@/components/tenant-requests/request-status-badge"
import { errorCode, errorMessage, fieldErrors } from "@/lib/api"
import { EMPTY, formatVnDateTime, todayIsoDate } from "@/lib/format"
import { isTenant, type User } from "@/lib/types/auth"
import { GENDER_LABELS, type Gender } from "@/lib/types/occupants"
import {
  OCCUPANT_CHANGE_ACTION_LABELS,
  TENANT_REQUEST_TYPE_LABELS,
  type CreateTenantRequestPayload,
  type OccupantChangeAction,
  type TenantRequestType,
} from "@/lib/types/tenant-requests"

const BREADCRUMBS = [{ label: "Người thuê" }, { label: "Yêu cầu của tôi" }]

export function TenantRequestsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => isTenant(user.roles)}>
      {(user) => <TenantRequestsContent user={user} />}
    </AuthGate>
  )
}

// Giới tính không bắt buộc (DTO người ở của API cho phép bỏ trống)
const NO_GENDER = "UNSPECIFIED"

function fieldError(errors: { field: string; message: string }[], field: string) {
  return errors.find((item) => item.field === field)?.message
}

function TenantRequestsContent({ user }: { user: User }) {
  const roomQuery = useTenantRoom(isTenant(user.roles))
  const contractQuery = useMyContract(isTenant(user.roles))
  const [kind, setKind] = useState<TenantRequestType>("MAINTENANCE")
  const [action, setAction] = useState<OccupantChangeAction>("ADD")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [fullName, setFullName] = useState("")
  const [dateOfBirth, setDateOfBirth] = useState("")
  const [hometown, setHometown] = useState("")
  const [idNumber, setIdNumber] = useState("")
  const [relationship, setRelationship] = useState("")
  const [gender, setGender] = useState<Gender | typeof NO_GENDER>(NO_GENDER)
  const [occupantId, setOccupantId] = useState("")
  const [moveOutDate, setMoveOutDate] = useState("")
  const [updateFullName, setUpdateFullName] = useState("")
  const [errors, setErrors] = useState<{ field: string; message: string }[]>([])
  const formRef = useRef<HTMLFieldSetElement>(null)

  // Lỗi hiện ngay cạnh ô nhập; đưa con trỏ tới ô lỗi đầu tiên sau khi giao diện vẽ lại
  const showErrors = (next: { field: string; message: string }[]) => {
    setErrors(next)
    if (next.length > 0) requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const pageSize = 10

  const historyQuery = useMyTenantRequests({ page, pageSize }, isTenant(user.roles))
  const createMutation = useCreateTenantRequest()
  const occupants = contractQuery.data?.occupants?.filter((item) => item.id && !item.moveOutDate) ?? []
  const readOnly = user.status === "READ_ONLY"

  const validateDraft = () => {
    const next: { field: string; message: string }[] = []
    const trimmedTitle = title.trim()
    // Cùng thông báo với kiểm tra ở API (AC-31-02)
    if (!trimmedTitle) next.push({ field: "title", message: "Tiêu đề không được để trống" })
    else if (trimmedTitle.length < 5 || trimmedTitle.length > 100) next.push({ field: "title", message: "Tiêu đề từ 5 đến 100 ký tự" })
    if (description.trim().length > 1000) next.push({ field: "description", message: "Mô tả tối đa 1.000 ký tự" })
    if (kind === "MAINTENANCE") {
      showErrors(next)
      return next.length === 0
    }
    if (action === "ADD") {
      if (!fullName.trim()) next.push({ field: "occupantChange.proposedData.fullName", message: "Họ và tên không được để trống" })
      if (!dateOfBirth) next.push({ field: "occupantChange.proposedData.dateOfBirth", message: "Ngày sinh không được để trống" })
      else if (dateOfBirth >= todayIsoDate()) next.push({ field: "occupantChange.proposedData.dateOfBirth", message: "Ngày sinh phải trước hôm nay" })
      if (!hometown.trim()) next.push({ field: "occupantChange.proposedData.hometown", message: "Quê quán không được để trống" })
      if (!/^\d{12}$/.test(idNumber)) next.push({ field: "occupantChange.proposedData.idNumber", message: "Số CCCD phải gồm đúng 12 chữ số" })
      if (relationship.trim().length > 50) next.push({ field: "occupantChange.proposedData.relationshipToPrimary", message: "Quan hệ tối đa 50 ký tự" })
    }
    if ((action === "MOVE_OUT" || action === "UPDATE") && !occupantId) {
      next.push({ field: "occupantChange.occupantId", message: "Chưa chọn người ở" })
    }
    if (action === "MOVE_OUT" && !moveOutDate) next.push({ field: "occupantChange.moveOutDate", message: "Chưa nhập ngày rời đi" })
    if (action === "UPDATE" && !updateFullName.trim()) next.push({ field: "occupantChange.proposedData.fullName", message: "Chưa nhập họ tên mới" })
    showErrors(next)
    return next.length === 0
  }

  const submit = () => {
    setSubmitError(null)
    if (!validateDraft()) return
    const payload: CreateTenantRequestPayload =
      kind === "MAINTENANCE"
        ? { type: "MAINTENANCE", title: title.trim(), description: description.trim() || undefined }
        : action === "ADD"
        ? {
            type: "OCCUPANT_CHANGE" as const,
            title: title.trim(),
            description: description.trim() || undefined,
            occupantChange: {
              action: "ADD" as const,
              proposedData: {
                fullName: fullName.trim(),
                dateOfBirth,
                hometown: hometown.trim(),
                idNumber: idNumber.trim(),
                ...(relationship.trim() ? { relationshipToPrimary: relationship.trim() } : {}),
                ...(gender !== NO_GENDER ? { gender } : {}),
              },
            },
          }
        : action === "MOVE_OUT"
          ? {
              type: "OCCUPANT_CHANGE" as const,
              title: title.trim(),
              description: description.trim() || undefined,
              occupantChange: { action: "MOVE_OUT" as const, occupantId, moveOutDate },
            }
          : {
              type: "OCCUPANT_CHANGE" as const,
              title: title.trim(),
              description: description.trim() || undefined,
              occupantChange: { action: "UPDATE" as const, occupantId, proposedData: { fullName: updateFullName.trim() } },
            }
    createMutation.mutate(payload, {
      onSuccess: () => {
        toast.success("Gửi yêu cầu thành công!")
        setErrors([])
        setSubmitError(null)
        setPage(1)
        historyQuery.refetch()
        setTitle("")
        setDescription("")
        setFullName("")
        setDateOfBirth("")
        setHometown("")
        setIdNumber("")
        setRelationship("")
        setGender(NO_GENDER)
        setUpdateFullName("")
        setOccupantId("")
        setMoveOutDate("")
      },
      onError: (error) => {
        const code = errorCode(error)
        if (code === "TENANT_READ_ONLY") setSubmitError("Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem")
        else if (code === "VALIDATION_ERROR") showErrors(fieldErrors(error))
        else setSubmitError(errorMessage(error, "Không gửi được yêu cầu"))
      },
    })
  }

  const changeAction = (value: OccupantChangeAction) => {
    setAction(value)
    setErrors([])
  }

  const changeKind = (value: TenantRequestType) => {
    setKind(value)
    setErrors([])
  }

  const history = historyQuery.data?.data ?? []

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Yêu cầu của tôi</h1>
        <p className="text-sm text-muted-foreground">Báo hỏng hóc, phản ánh hoặc đề xuất thay đổi người ở. Quản lý xem xét và phản hồi tại đây.</p>
      </div>

      {readOnly && (
        <Alert>
          <AlertCircle className="size-4" />
          <AlertDescription>Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem. Không thể gửi yêu cầu mới.</AlertDescription>
        </Alert>
      )}

      {submitError && (
        <Alert variant="destructive"><AlertDescription>{submitError}</AlertDescription></Alert>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="size-4" />Thông tin phòng</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {roomQuery.isPending ? <Skeleton className="h-20 w-full" /> : roomQuery.isError ? (
              <Alert variant="destructive"><AlertDescription>Không tải được thông tin phòng</AlertDescription></Alert>
            ) : (
              <>
                <p className="text-lg font-semibold">Phòng {roomQuery.data?.room.code}</p>
                <p className="text-xs text-muted-foreground">Hợp đồng {contractQuery.data?.contractNumber ?? user.tenant?.contractId ?? EMPTY}</p>
                <div className="border-t pt-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Người ở hiện tại</p>
                  {(roomQuery.data?.occupants.length ?? 0) === 0 ? (
                    <p className="text-sm text-muted-foreground">Chưa có dữ liệu người ở</p>
                  ) : (
                    roomQuery.data?.occupants.map((item) => (
                      <div key={item.fullName} className="flex justify-between gap-2 py-1 text-sm">
                        <span>{item.fullName}</span>
                        {item.isPrimary && <Badge variant="secondary">Người đứng tên</Badge>}
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><FilePlus2 className="size-4" />Tạo yêu cầu</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <fieldset ref={formRef} disabled={readOnly || createMutation.isPending} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="request-kind">Loại yêu cầu</Label>
                    <Select value={kind} onValueChange={(value) => changeKind(value as TenantRequestType)}>
                      <SelectTrigger id="request-kind" className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MAINTENANCE">{TENANT_REQUEST_TYPE_LABELS.MAINTENANCE}</SelectItem>
                        <SelectItem value="OCCUPANT_CHANGE">{TENANT_REQUEST_TYPE_LABELS.OCCUPANT_CHANGE}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {kind === "OCCUPANT_CHANGE" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="request-occupant-action">Thao tác</Label>
                      <Select value={action} onValueChange={(value) => changeAction(value as OccupantChangeAction)}>
                        <SelectTrigger id="request-occupant-action" className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADD">Thêm người ở</SelectItem>
                          <SelectItem value="MOVE_OUT">Xin người rời đi</SelectItem>
                          <SelectItem value="UPDATE">Đề xuất đổi họ tên</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="request-title">Tiêu đề *</Label>
                  <Input
                    id="request-title"
                    name="title"
                    autoComplete="off"
                    value={title}
                    maxLength={100}
                    placeholder={kind === "MAINTENANCE" ? "Ví dụ: Vòi nước nhà tắm bị rỉ…" : undefined}
                    onChange={(e) => setTitle(e.target.value)}
                    aria-invalid={Boolean(fieldError(errors, "title"))}
                    aria-describedby={fieldError(errors, "title") ? "request-title-error" : undefined}
                  />
                  {fieldError(errors, "title") && <p id="request-title-error" className="text-xs text-destructive">{fieldError(errors, "title")}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="request-description">Mô tả</Label>
                  <Textarea
                    id="request-description"
                    name="description"
                    rows={3}
                    maxLength={1000}
                    value={description}
                    placeholder={kind === "MAINTENANCE" ? "Vị trí, tình trạng, thời điểm phát hiện…" : undefined}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  {fieldError(errors, "description") && <p className="text-xs text-destructive">{fieldError(errors, "description")}</p>}
                </div>

                {kind === "OCCUPANT_CHANGE" && action === "ADD" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      { key: "fullName", label: "Họ và tên *", value: fullName, set: setFullName, type: "text" },
                      { key: "dateOfBirth", label: "Ngày sinh *", value: dateOfBirth, set: setDateOfBirth, type: "date" },
                      { key: "hometown", label: "Quê quán *", value: hometown, set: setHometown, type: "text" },
                      { key: "idNumber", label: "Số CCCD *", value: idNumber, set: setIdNumber, type: "text" },
                      { key: "relationshipToPrimary", label: "Quan hệ với người đứng tên", value: relationship, set: setRelationship, type: "text" },
                    ].map((field) => {
                      const apiField = `occupantChange.proposedData.${field.key}`
                      return (
                        <div className="space-y-1.5" key={field.key}>
                          <Label htmlFor={`request-${field.key}`}>{field.label}</Label>
                          {field.type === "date" ? (
                            <DateInput
                              id={`request-${field.key}`}
                              value={field.value}
                              onValueChange={field.set}
                              max={todayIsoDate()}
                              aria-invalid={Boolean(fieldError(errors, apiField))}
                            />
                          ) : (
                            <Input
                              id={`request-${field.key}`}
                              maxLength={field.key === "idNumber" ? 12 : undefined}
                              inputMode={field.key === "idNumber" ? "numeric" : undefined}
                              value={field.value}
                              onChange={(e) => field.set(e.target.value)}
                              aria-invalid={Boolean(fieldError(errors, apiField))}
                            />
                          )}
                          {fieldError(errors, apiField) && <p className="text-xs text-destructive">{fieldError(errors, apiField)}</p>}
                        </div>
                      )
                    })}
                    <div className="space-y-1.5">
                      <Label htmlFor="request-gender">Giới tính</Label>
                      <Select value={gender} onValueChange={(value) => setGender(value as Gender | typeof NO_GENDER)}>
                        <SelectTrigger id="request-gender" className="w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_GENDER}>Không chọn</SelectItem>
                          {(Object.keys(GENDER_LABELS) as Gender[]).map((value) => <SelectItem key={value} value={value}>{GENDER_LABELS[value]}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {kind === "OCCUPANT_CHANGE" && (action === "MOVE_OUT" || action === "UPDATE") && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Người ở</Label>
                      {occupants.length === 0 ? (
                        <Alert><AlertDescription>Chưa lấy được danh sách người ở của phòng nên chưa chọn được người cần rời đi hoặc cập nhật. Vui lòng tải lại trang, nếu vẫn lỗi thì liên hệ Quản lý.</AlertDescription></Alert>
                      ) : (
                        <Select value={occupantId} onValueChange={setOccupantId}>
                          <SelectTrigger><SelectValue placeholder="Chọn người ở..." /></SelectTrigger>
                          <SelectContent>{occupants.map((item) => <SelectItem key={item.id} value={item.id!}>{item.fullName}</SelectItem>)}</SelectContent>
                        </Select>
                      )}
                      {fieldError(errors, "occupantChange.occupantId") && <p className="text-xs text-destructive">{fieldError(errors, "occupantChange.occupantId")}</p>}
                    </div>
                    {action === "MOVE_OUT" ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="move-out-date">Ngày rời đi *</Label>
                        <DateInput id="move-out-date" value={moveOutDate} onValueChange={setMoveOutDate} />
                        {fieldError(errors, "occupantChange.moveOutDate") && <p className="text-xs text-destructive">{fieldError(errors, "occupantChange.moveOutDate")}</p>}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Label htmlFor="update-name">Họ tên đề xuất *</Label>
                        <Input id="update-name" value={updateFullName} onChange={(e) => setUpdateFullName(e.target.value)} />
                        {fieldError(errors, "occupantChange.proposedData.fullName") && <p className="text-xs text-destructive">{fieldError(errors, "occupantChange.proposedData.fullName")}</p>}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <Button type="button" onClick={submit} disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Đang gửi…" : "Gửi yêu cầu"}
                  </Button>
                </div>
              </fieldset>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><History className="size-4" />Lịch sử yêu cầu</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Mã</TableHead><TableHead>Tiêu đề</TableHead><TableHead>Ngày gửi</TableHead><TableHead>Trạng thái</TableHead><TableHead>Phản hồi</TableHead></TableRow></TableHeader>
              <TableBody>
                {historyQuery.isPending ? <TableRow><TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell></TableRow> :
                  historyQuery.isError ? (
                    <TableRow><TableCell colSpan={5} className="h-24 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-sm text-destructive">Không tải được lịch sử yêu cầu</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => historyQuery.refetch()}>Thử lại</Button>
                      </div>
                    </TableCell></TableRow>
                  ) :
                    history.length === 0 ? <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Chưa có yêu cầu nào</TableCell></TableRow> :
                      history.map((request) => (
                        <TableRow key={request.id}>
                          <TableCell className="font-mono text-xs">{request.id.slice(0, 8)}</TableCell>
                          <TableCell className="min-w-48">
                            <p className="font-medium">{request.title}</p>
                            <p className="text-xs text-muted-foreground">{request.occupantChange ? OCCUPANT_CHANGE_ACTION_LABELS[request.occupantChange.action] : TENANT_REQUEST_TYPE_LABELS[request.type] ?? request.type}</p>
                          </TableCell>
                          <TableCell className="whitespace-nowrap tabular-nums">{formatVnDateTime(request.submittedAt)}</TableCell>
                          <TableCell><RequestStatusBadge type={request.type} status={request.status} /></TableCell>
                          <TableCell className="min-w-48">
                            {request.responseNote ? <p className="whitespace-pre-wrap wrap-break-word">{request.responseNote}</p> : !request.handledBy && <p className="text-muted-foreground">{EMPTY}</p>}
                            {request.handledBy && <p className="text-xs text-muted-foreground">{request.handledBy.fullName} · {formatVnDateTime(request.handledAt)}</p>}
                          </TableCell>
                        </TableRow>
                      ))}
              </TableBody>
            </Table>
          </div>
          {historyQuery.data && historyQuery.data.meta.totalItems > 0 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
              <span>Tổng {historyQuery.data.meta.totalItems} yêu cầu · Trang {historyQuery.data.meta.page}/{historyQuery.data.meta.totalPages}</span>
              <div className="flex gap-2">
                <Button type="button" size="icon" variant="outline" className="size-8" aria-label="Trang trước" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="size-4" /></Button>
                <Button type="button" size="icon" variant="outline" className="size-8" aria-label="Trang sau" disabled={page >= historyQuery.data.meta.totalPages} onClick={() => setPage((p) => p + 1)}><ChevronRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
