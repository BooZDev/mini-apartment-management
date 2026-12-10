"use client"

import { ChevronLeft, ChevronRight, Eye, RefreshCw, RotateCcw, X } from "lucide-react"
import { Fragment, useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DateInput } from "@/components/ui/date-input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuditLogs } from "@/hooks/use-audit-logs"
import { errorMessage } from "@/lib/api"
import { EMPTY, formatVnd, formatVnDate, formatVnDateTime } from "@/lib/format"
import { hasAnyRole, ROLE_LABELS } from "@/lib/types/auth"
import {
  APPROVAL_STATUS_LABELS,
  CALCULATION_METHOD_LABELS,
  formatBillingPeriod,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  REFUND_METHOD_LABELS,
} from "@/lib/types/billing"
import { GENDER_LABELS, RESIDENCE_STATUS_LABELS } from "@/lib/types/occupants"
import {
  AUDIT_ACTION_GROUPS,
  AUDIT_ENTITY_LABELS,
  AUDIT_FIELD_LABELS,
  auditActionLabel,
  auditEntityLabel,
  type AuditLog,
} from "@/lib/types/audit-logs"

const BREADCRUMBS = [{ label: "Tài khoản & Hệ thống" }, { label: "Nhật ký hoạt động" }]
const ALL = "ALL"
const DEFAULT_PAGE_SIZE = 20
const PAGE_SIZES = [10, 20, 50, 100]
const RANGE_ERROR_ID = "audit-range-error"

type ActorFilter = { id: string; name: string }
type EntityFilter = { id: string; label: string }

/** US-33 (AUD-01): chỉ Chủ nhà xem nhật ký thao tác về tiền, xem và xuất dữ liệu cá nhân. */
export function AuditLogsPageClient() {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => hasAnyRole(user.roles, ["OWNER"])}>
      {() => <AuditLogsContent />}
    </AuthGate>
  )
}

function AuditLogsContent() {
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [action, setAction] = useState(ALL)
  const [entityType, setEntityType] = useState(ALL)
  // Lọc theo người, theo đối tượng: bấm vào tên hoặc đối tượng ở dòng nhật ký (Chủ nhà không có danh sách tài khoản)
  const [actor, setActor] = useState<ActorFilter | null>(null)
  const [entity, setEntity] = useState<EntityFilter | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const [detail, setDetail] = useState<AuditLog | null>(null)

  const rangeError = fromDate && toDate && toDate < fromDate ? "Đến ngày không được trước từ ngày, hãy chọn lại" : null

  const query = {
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    actorId: actor?.id,
    action: action === ALL ? undefined : action,
    entityType: entityType === ALL ? undefined : entityType,
    entityId: entity?.id,
    page,
    pageSize,
  }

  const { data, isPending, isFetching, error, refetch } = useAuditLogs(query, !rangeError)
  // Lỗi khi chưa có dữ liệu cũ: không hiện "Không có nhật ký" như thể đã tải xong
  const loadFailed = Boolean(error) && !data

  const rows = data?.data ?? []
  const meta = data?.meta
  const totalItems = meta?.totalItems ?? rows.length
  const totalPages = Math.max(1, meta?.totalPages ?? 1)
  const startIndex = rows.length === 0 ? 0 : (page - 1) * pageSize + 1
  const endIndex = rows.length === 0 ? 0 : startIndex + rows.length - 1
  const hasActiveFilters = Boolean(fromDate || toDate || actor || entity || action !== ALL || entityType !== ALL)

  function resetFilters() {
    setFromDate("")
    setToDate("")
    setAction(ALL)
    setEntityType(ALL)
    setActor(null)
    setEntity(null)
    setPage(1)
  }

  // Đổi bộ lọc thì về trang 1
  function change<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value)
      setPage(1)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">Nhật ký hoạt động</h1>
          <p className="text-sm text-muted-foreground">
            Mọi thay đổi về tiền, mọi lần xem hoặc xuất dữ liệu cá nhân. Nhật ký chỉ thêm, không sửa, không xóa; mới nhất ở trên cùng.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "mr-2 size-4 animate-spin" : "mr-2 size-4"} />
          Làm mới
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Bộ lọc</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1.5">
              <Label htmlFor="audit-from" className="text-xs font-semibold">
                Từ ngày
              </Label>
              <DateInput
                id="audit-from"
                value={fromDate}
                max={toDate || undefined}
                onValueChange={change(setFromDate)}
                aria-invalid={rangeError ? true : undefined}
                aria-describedby={rangeError ? RANGE_ERROR_ID : undefined}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="audit-to" className="text-xs font-semibold">
                Đến ngày (tính cả ngày này)
              </Label>
              <DateInput
                id="audit-to"
                value={toDate}
                min={fromDate || undefined}
                onValueChange={change(setToDate)}
                aria-invalid={rangeError ? true : undefined}
                aria-describedby={rangeError ? RANGE_ERROR_ID : undefined}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="audit-action" className="text-xs font-semibold">
                Hành động
              </Label>
              <Select value={action} onValueChange={change(setAction)}>
                <SelectTrigger id="audit-action" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-80">
                  <SelectItem value={ALL}>Tất cả hành động</SelectItem>
                  {AUDIT_ACTION_GROUPS.map((group) => (
                    <SelectGroup key={group.label}>
                      <SelectLabel>{group.label}</SelectLabel>
                      {group.actions.map((code) => (
                        <SelectItem key={code} value={code}>
                          {auditActionLabel(code)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="audit-entity-type" className="text-xs font-semibold">
                Loại đối tượng
              </Label>
              <Select value={entityType} onValueChange={change(setEntityType)}>
                <SelectTrigger id="audit-entity-type" className="w-full bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-80">
                  <SelectItem value={ALL}>Tất cả đối tượng</SelectItem>
                  {Object.entries(AUDIT_ENTITY_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {rangeError ? (
            <p id={RANGE_ERROR_ID} role="alert" className="text-sm text-destructive">
              {rangeError}
            </p>
          ) : null}

          {actor || entity || hasActiveFilters ? (
            <div className="flex flex-wrap items-center gap-2">
              {actor ? <FilterChip label={`Người thao tác: ${actor.name}`} onRemove={() => change(setActor)(null)} /> : null}
              {entity ? <FilterChip label={`Đối tượng: ${entity.label}`} onRemove={() => change(setEntity)(null)} /> : null}
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                <RotateCcw className="mr-2 size-4" />
                Xóa lọc
              </Button>
            </div>
          ) : null}

          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-4">
                <span>{errorMessage(error, "Không tải được nhật ký")}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
                  Thử lại
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="h-11 px-5 text-xs font-semibold">Thời điểm</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Người thao tác</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Hành động</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Đối tượng</TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold">Tóm tắt</TableHead>
                  <TableHead className="h-11 px-5 text-right text-xs font-semibold">Chi tiết</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPending && !rangeError ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={6} className="px-5">
                        <Skeleton className="h-6 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : loadFailed ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                      Chưa tải được nhật ký. Bấm Thử lại ở thông báo phía trên.
                    </TableCell>
                  </TableRow>
                ) : rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-sm text-muted-foreground">
                      {rangeError ? "Chọn lại khoảng ngày để xem nhật ký" : "Không có nhật ký phù hợp"}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => (
                    <AuditTableRow
                      key={row.id}
                      row={row}
                      onFilterActor={() => change(setActor)({ id: row.actor.id as string, name: row.actor.fullName })}
                      onFilterEntity={() =>
                        change(setEntity)({ id: row.entityId as string, label: `Cùng đối tượng: ${auditEntityLabel(row.entityType)}` })
                      }
                      onOpenDetail={() => setDetail(row)}
                    />
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!isPending && !loadFailed && rows.length > 0 ? (
            <div className="flex flex-col items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground sm:flex-row">
              <div className="flex items-center gap-3">
                <span>
                  Hiển thị{" "}
                  <strong>
                    {startIndex}-{endIndex}
                  </strong>{" "}
                  trong tổng số <strong>{totalItems}</strong> mục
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
                      {PAGE_SIZES.map((size) => (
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
          ) : null}
        </CardContent>
      </Card>

      <AuditDetailDialog log={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Badge variant="secondary" className="h-7 gap-1 rounded-md pr-1 pl-2 text-xs font-medium">
      {label}
      <button type="button" onClick={onRemove} aria-label={`Bỏ lọc ${label}`} className="rounded-sm p-0.5 hover:bg-background/60">
        <X className="size-3.5" />
      </button>
    </Badge>
  )
}

function AuditTableRow({
  row,
  onFilterActor,
  onFilterEntity,
  onOpenDetail,
}: {
  row: AuditLog
  onFilterActor: () => void
  onFilterEntity: () => void
  onOpenDetail: () => void
}) {
  return (
    <TableRow>
      <TableCell className="px-5 whitespace-nowrap tabular-nums">{formatVnDateTime(row.occurredAt)}</TableCell>
      <TableCell className="px-4">
        {row.actor.id ? (
          <button
            type="button"
            onClick={onFilterActor}
            title="Chỉ xem nhật ký của người này"
            className="text-left hover:underline focus-visible:underline"
          >
            <span className="block font-medium">{row.actor.fullName}</span>
            <span className="block text-xs text-muted-foreground">{row.actor.username}</span>
          </button>
        ) : (
          <Badge variant="outline" className="h-5 rounded-md px-1.5 text-[11px] font-medium">
            {row.actor.fullName}
          </Badge>
        )}
      </TableCell>
      <TableCell className="px-4">
        <span className="block font-medium">{auditActionLabel(row.action)}</span>
      </TableCell>
      <TableCell className="px-4">
        <span className="block">{auditEntityLabel(row.entityType)}</span>
        {row.entityId ? (
          <button
            type="button"
            onClick={onFilterEntity}
            title="Chỉ xem nhật ký của đối tượng này"
            className="text-xs text-primary hover:underline focus-visible:underline"
          >
            Cùng đối tượng
          </button>
        ) : (
          <span className="text-xs text-muted-foreground">{EMPTY}</span>
        )}
      </TableCell>
      <TableCell className="max-w-md px-4">
        <span className="line-clamp-2 text-sm" title={row.summary}>
          {row.summary}
        </span>
      </TableCell>
      <TableCell className="px-5 text-right">
        <Button type="button" variant="ghost" size="icon-sm" onClick={onOpenDetail} aria-label="Xem chi tiết mục nhật ký">
          <Eye className="size-4" />
        </Button>
      </TableCell>
    </TableRow>
  )
}

function AuditDetailDialog({ log, onClose }: { log: AuditLog | null; onClose: () => void }) {
  return (
    <Dialog open={log !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {log ? (
          <>
            <DialogHeader>
              <DialogTitle>{auditActionLabel(log.action)}</DialogTitle>
              <DialogDescription>{formatVnDateTime(log.occurredAt)}</DialogDescription>
            </DialogHeader>
            <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[9rem_1fr]">
              <dt className="text-muted-foreground">Người thao tác</dt>
              <dd>
                {log.actor.fullName} <span className="text-muted-foreground">({log.actor.username})</span>
              </dd>
              <dt className="text-muted-foreground">Đối tượng</dt>
              <dd>{auditEntityLabel(log.entityType)}</dd>
              <dt className="text-muted-foreground">Tóm tắt</dt>
              <dd>{log.summary}</dd>
            </dl>
            <div className="grid gap-4 sm:grid-cols-2">
              <ValuesBlock title="Giá trị trước" value={log.before} />
              <ValuesBlock title="Giá trị sau" value={log.after} />
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

// Mã định danh nội bộ không có ý nghĩa với người xem nhật ký
const HIDDEN_FIELD = /Id$/
const MONEY_FIELDS = new Set(["amount", "applied", "deposit", "depositApplied", "depositRefund", "listedPrice", "monthlyRent", "settlementTotal", "totalAmount", "unitPrice"])
const DATE_FIELDS = new Set(["paidOn", "spentOn", "startDate", "endDate", "endedOn", "effectiveFrom", "coverageFrom", "coverageTo", "moveInDate", "moveOutDate", "lastMoveOutDate", "replacedOn", "refundedOn", "dateOfBirth", "billingDate", "dueDate"])
// Mã giá trị (trạng thái, hình thức, vai trò...) sang nhãn tiếng Việt
const VALUE_LABELS: Record<string, string> = {
  ...REFUND_METHOD_LABELS,
  ...PAYMENT_METHOD_LABELS,
  ...PAYMENT_STATUS_LABELS,
  ...APPROVAL_STATUS_LABELS,
  ...CALCULATION_METHOD_LABELS,
  ...ROLE_LABELS,
  ...GENDER_LABELS,
  ...RESIDENCE_STATUS_LABELS,
  ELECTRICITY: "Điện",
  WATER: "Nước",
}
// Chữ người dùng gõ (mã phòng, tên, ghi chú...) giữ nguyên, không dịch dù trùng một mã giá trị như CASH
const FREE_TEXT_FIELDS = new Set(["addendumNumber", "category", "code", "contractNumber", "description", "email", "endNote", "fullName", "hometown", "invoiceCode", "name", "note", "phone", "reason", "receiptNumber", "refundNumber", "relationshipToPrimary", "roomCode", "targetInvoiceCode", "tenantUsername", "unit", "username"])

function formatAuditValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return EMPTY
  if (typeof value === "boolean") return value ? "Có" : "Không"
  if (Array.isArray(value)) {
    if (value.length === 0) return EMPTY
    if (key === "changedFields") return value.map((field) => AUDIT_FIELD_LABELS[String(field)] ?? String(field)).join(", ")
    return value.map((item) => formatAuditValue(key, item)).join("; ")
  }
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([field]) => !HIDDEN_FIELD.test(field))
      .map(([field, item]) => `${AUDIT_FIELD_LABELS[field] ?? field}: ${formatAuditValue(field, item)}`)
      .join(", ")
  }
  if (typeof value === "number") return MONEY_FIELDS.has(key) ? formatVnd(value) : value.toLocaleString("vi-VN")
  const text = String(value)
  if (DATE_FIELDS.has(key)) return formatVnDate(text)
  if (key === "period") return formatBillingPeriod(text)
  if (FREE_TEXT_FIELDS.has(key)) return text
  return VALUE_LABELS[text] ?? text
}

function ValuesBlock({ title, value }: { title: string; value: Record<string, unknown> | null }) {
  const entries = Object.entries(value ?? {}).filter(([key]) => !HIDDEN_FIELD.test(key))
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-semibold">{title}</h3>
      {entries.length > 0 ? (
        <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-md border bg-muted/40 p-3 text-xs">
          {entries.map(([key, item]) => (
            <Fragment key={key}>
              <dt className="text-muted-foreground">{AUDIT_FIELD_LABELS[key] ?? key}</dt>
              <dd className="wrap-anywhere">{formatAuditValue(key, item)}</dd>
            </Fragment>
          ))}
        </dl>
      ) : (
        <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">Không có</p>
      )}
    </div>
  )
}
