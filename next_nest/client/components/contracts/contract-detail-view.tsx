"use client"

import {
  CalendarDays,
  FileClock,
  FileText,
  Gauge,
  Layers,
  ReceiptText,
  Users,
  type LucideIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EMPTY, formatDateRange, formatVnd, formatVnDate, formatVnDateTime, todayIsoDate } from "@/lib/format"
import {
  daysUntil,
  formatPeriod,
  METER_LABELS,
  METER_UNITS,
  type Contract,
  type MeterReading,
} from "@/lib/types/contracts"
import { ContractStatusBadge, ExpiringBadge } from "./contract-status-badge"

/** Hợp đồng còn bao nhiêu ngày thì báo sắp hết hạn. */
export const EXPIRING_SOON_DAYS = 30

function SectionCard({
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Card className="gap-4 rounded-2xl shadow-xs">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="size-4 text-primary" />
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Field({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm font-semibold">{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  )
}

function Readings({ readings, empty }: { readings: MeterReading[]; empty: string }) {
  if (readings.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <dl className="grid grid-cols-2 gap-3">
      {readings.map((r) => (
        <div key={r.meterType} className="rounded-xl border bg-muted/40 px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">{METER_LABELS[r.meterType]}</dt>
          <dd className="mt-0.5 text-lg font-bold tabular-nums">
            {r.reading.toLocaleString("vi-VN")}
            <span className="ml-1 text-xs font-normal text-muted-foreground">{METER_UNITS[r.meterType]}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Tiến độ thời hạn thuê, chỉ có nghĩa khi hợp đồng đang hiệu lực. */
function TermProgress({ contract, today }: { contract: Contract; today: string }) {
  const total = Math.max(1, daysUntil(contract.endDate, contract.startDate) + 1)
  const elapsed = Math.min(total, Math.max(0, daysUntil(today, contract.startDate) + 1))
  const percent = Math.round((elapsed / total) * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Đã thuê {elapsed} / {total} ngày</span>
        <span>{percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

export function ContractDetailView({
  contract,
  title,
  actions,
  servicesAction,
}: {
  contract: Contract
  title: string
  actions?: React.ReactNode
  /** Nút thao tác trên thẻ dịch vụ đăng ký (Quản lý cập nhật dịch vụ). */
  servicesAction?: React.ReactNode
}) {
  const today = todayIsoDate()
  const daysLeft = daysUntil(contract.endDate, today)
  const expiringSoon = contract.status === "ACTIVE" && daysLeft <= EXPIRING_SOON_DAYS
  const daysToStart = daysUntil(contract.startDate, today)
  const rentChanged = contract.currentMonthlyRent !== contract.monthlyRent
  const occupants = contract.occupants
  const currentOccupants = occupants?.filter((o) => !o.moveOutDate).length ?? 0
  const showOccupantDetails = occupants?.some((o) => o.moveInDate !== undefined) ?? false

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            <ContractStatusBadge contract={contract} />
            {expiringSoon && <ExpiringBadge daysLeft={daysLeft} />}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Phòng <span className="font-semibold text-foreground">{contract.roomCode}</span>
            {/* Tiêu đề đã có số hợp đồng thì không lặp lại */}
            {!(contract.contractNumber && title.includes(contract.contractNumber)) &&
              ` · Số hợp đồng ${contract.contractNumber ?? "chưa ghi"}`}
            {" · "}Ký ngày {formatVnDate(contract.signedOn)}
          </p>
        </div>
        {/* Nút được xuống dòng trong phần còn lại của hàng, không đẩy trang rộng ra ở màn hình vừa */}
        {actions && <div className="flex min-w-0 flex-wrap gap-2 sm:justify-end">{actions}</div>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <SectionCard icon={FileText} title="Điều khoản thuê">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
              <Field label="Người thuê chính" value={contract.primaryTenant.fullName} />
              <Field
                label="Thời hạn"
                value={formatDateRange(contract.startDate, contract.endDate)}
                hint={
                  contract.status === "UPCOMING"
                    ? `Bắt đầu sau ${daysToStart} ngày`
                    : contract.status === "ACTIVE"
                      ? `Còn ${Math.max(0, daysLeft)} ngày`
                      : undefined
                }
              />
              <Field
                label="Giá thuê hiện tại"
                value={<span className="text-primary">{formatVnd(contract.currentMonthlyRent)} / tháng</span>}
                hint={rentChanged ? `Ban đầu ${formatVnd(contract.monthlyRent)}, đổi theo phụ lục gia hạn` : undefined}
              />
              <Field
                label="Chu kỳ thu tiền phòng hiện tại"
                value={`${contract.currentRentCycleMonths ?? contract.rentCycleMonths ?? 1} tháng`}
                hint={contract.currentRentCycleMonths !== contract.rentCycleMonths
                  ? `Chu kỳ ban đầu ${contract.rentCycleMonths} tháng`
                  : undefined}
              />
              <Field label="Tiền cọc" value={formatVnd(contract.deposit)} />
              <div className="sm:col-span-2">
                <Field label="Ghi chú" value={<span className="font-normal">{contract.note || EMPTY}</span>} />
              </div>
            </dl>
            {contract.status === "ACTIVE" && (
              <div className="mt-5">
                <TermProgress contract={contract} today={today} />
              </div>
            )}
          </SectionCard>

          {occupants && (
            <SectionCard
              icon={Users}
              title="Người ở"
              description={
                showOccupantDetails
                  ? `${currentOccupants} người đang ở${occupants.length > currentOccupants ? `, ${occupants.length - currentOccupants} người đã rời đi` : ""}`
                  : `${occupants.length} người theo hợp đồng`
              }
            >
              {occupants.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có người ở.</p>
              ) : (
                <div className="-mx-6 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="px-6 text-xs">Họ tên</TableHead>
                        <TableHead className="text-xs">Vai trò</TableHead>
                        {showOccupantDetails && <TableHead className="text-xs">Điện thoại</TableHead>}
                        {showOccupantDetails && <TableHead className="px-6 text-xs">Thời gian ở</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {occupants.map((o, index) => (
                        <TableRow key={o.id ?? index} className={o.moveOutDate ? "text-muted-foreground" : undefined}>
                          <TableCell className="px-6 font-medium">{o.fullName}</TableCell>
                          <TableCell>
                            {o.isPrimary ? (
                              <Badge className="h-5 rounded-md px-1.5 text-[11px]">Chủ hợp đồng</Badge>
                            ) : (
                              <span className="text-sm">{o.relationshipToPrimary || "Người ở cùng"}</span>
                            )}
                          </TableCell>
                          {showOccupantDetails && <TableCell className="tabular-nums">{o.phone || EMPTY}</TableCell>}
                          {showOccupantDetails && (
                            <TableCell className="px-6 text-sm">
                              {o.moveOutDate
                                ? formatDateRange(o.moveInDate, o.moveOutDate)
                                : `Từ ${formatVnDate(o.moveInDate)}`}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </SectionCard>
          )}

          {contract.renewals.length > 0 && (
            <SectionCard icon={FileClock} title="Phụ lục gia hạn">
              <ol className="space-y-3">
                {contract.renewals.map((r, index) => (
                  <li key={`${r.effectiveFrom}-${index}`} className="rounded-xl border px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">Phụ lục {r.addendumNumber ?? `lần ${index + 1}`}</span>
                      <span className="text-xs text-muted-foreground">Ký ngày {formatVnDate(r.signedOn)}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Gia hạn từ {formatVnDate(r.previousEndDate)} đến{" "}
                      <span className="font-medium text-foreground">{formatVnDate(r.newEndDate)}</span>
                    </p>
                    {r.monthlyRent != null && (
                      <p className="mt-1 text-muted-foreground">Giá thuê {formatVnd(r.monthlyRent)} từ {formatVnDate(r.effectiveFrom)}</p>
                    )}
                    {r.rentCycleMonths != null && (
                      <p className="mt-1 text-muted-foreground">Chu kỳ thu tiền phòng {r.rentCycleMonths} tháng từ {formatVnDate(r.effectiveFrom)}</p>
                    )}
                  </li>
                ))}
              </ol>
            </SectionCard>
          )}

          {contract.status === "ENDED" && (
            <SectionCard
              icon={ReceiptText}
              title={contract.cancelledBeforeStart ? "Hủy hợp đồng" : "Thanh lý hợp đồng"}
            >
              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                <Field
                  label={contract.cancelledBeforeStart ? "Ngày hủy" : "Ngày kết thúc thực tế"}
                  value={formatVnDate(contract.endedOn)}
                />
                <Field
                  label="Hóa đơn thanh lý"
                  value={contract.settlementInvoiceId ? "Đã lập" : "Không có"}
                />
                <Field label="Tiền cọc đã cấn trừ" value={formatVnd(contract.depositApplied)} />
                <Field
                  label="Tiền cọc hoàn lại"
                  value={contract.depositRefundAmount === null ? EMPTY : formatVnd(contract.depositRefundAmount)}
                />
                <div className="sm:col-span-2">
                  <Field label="Ghi chú" value={<span className="font-normal">{contract.endNote || EMPTY}</span>} />
                </div>
              </dl>
              {!contract.cancelledBeforeStart && (
                <div className="mt-5 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Chỉ số chốt khi trả phòng</p>
                  <Readings readings={contract.finalReadings} empty="Chưa ghi chỉ số chốt." />
                </div>
              )}
            </SectionCard>
          )}
        </div>

        <div className="space-y-6">
          <SectionCard icon={Gauge} title="Chỉ số bàn giao">
            <Readings readings={contract.initialReadings} empty="Chưa ghi chỉ số bàn giao." />
          </SectionCard>

          <SectionCard icon={Layers} title="Dịch vụ đăng ký" action={servicesAction}>
            {contract.services.length === 0 ? (
              <p className="text-sm text-muted-foreground">Không đăng ký dịch vụ nào.</p>
            ) : (
              <ul className="divide-y">
                {contract.services.map((s) => (
                  <li key={`${s.chargeTypeId}-${s.fromPeriod}`} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{s.chargeTypeName}</p>
                      <p className="text-xs text-muted-foreground">
                        Từ kỳ {formatPeriod(s.fromPeriod)}
                        {s.toPeriod ? ` đến kỳ ${formatPeriod(s.toPeriod)}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-semibold tabular-nums">x{s.quantity}</span>
                      {s.toPeriod && (
                        <Badge variant="outline" className="h-5 rounded-md px-1.5 text-[11px] text-muted-foreground">
                          Đã ngừng
                        </Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard icon={CalendarDays} title="Mốc thời gian">
            <dl className="space-y-3">
              <Field label="Ngày ký" value={formatVnDate(contract.signedOn)} />
              <Field label="Ngày bắt đầu" value={formatVnDate(contract.startDate)} />
              <Field label="Ngày kết thúc theo hợp đồng" value={formatVnDate(contract.endDate)} />
              <Field label="Nhập vào hệ thống" value={formatVnDateTime(contract.createdAt)} />
            </dl>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
