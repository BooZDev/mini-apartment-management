import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  BillingPeriod,
  BillingPeriodsQueryParams,
  BillingSettings,
  CreateBillingPeriodPayload,
  InvoicePreview,
  IssueInvoicesPayload,
  IssueInvoicesResult,
  UpdateBillingPeriodPayload,
  UpdateBillingSettingsPayload,
} from "@/lib/types/billing"

// BIL-01: Danh sách kỳ hóa đơn (phân trang theo triển khai thực tế của máy chủ)
export async function getBillingPeriods(params: BillingPeriodsQueryParams = {}): Promise<Paginated<BillingPeriod>> {
  const res = await api.get<Paginated<BillingPeriod>>("/billing-periods", { params })
  return res.data
}

// BIL-02: Kế toán lên lịch kỳ thu
export async function createBillingPeriod(payload: CreateBillingPeriodPayload): Promise<BillingPeriod> {
  const res = await api.post<ApiData<BillingPeriod>>("/billing-periods", payload)
  return res.data.data
}

// BIL-03: Chi tiết kỳ hóa đơn
export async function getBillingPeriod(periodId: string): Promise<BillingPeriod> {
  const res = await api.get<ApiData<BillingPeriod>>(`/billing-periods/${periodId}`)
  return res.data.data
}

// BIL-04: Quản lý xem trước hóa đơn của kỳ (không lưu gì)
export async function previewBillingPeriod(periodId: string): Promise<InvoicePreview> {
  const res = await api.get<ApiData<InvoicePreview>>(`/billing-periods/${periodId}/preview`)
  return res.data.data
}

// BIL-05: Quản lý phát hành hóa đơn (kèm Idempotency-Key chống gửi lặp)
export async function issueBillingPeriod(
  periodId: string,
  payload: IssueInvoicesPayload = {},
  idempotencyKey?: string,
): Promise<IssueInvoicesResult> {
  const res = await api.post<ApiData<IssueInvoicesResult>>(`/billing-periods/${periodId}/issue`, payload, {
    headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : undefined,
  })
  return res.data.data
}

// BIL-08: Kế toán sửa lịch thu của kỳ chưa phát hành hóa đơn
export async function updateBillingPeriod(
  periodId: string,
  payload: UpdateBillingPeriodPayload,
): Promise<BillingPeriod> {
  const res = await api.patch<ApiData<BillingPeriod>>(`/billing-periods/${periodId}`, payload)
  return res.data.data
}

// BIL-09: Kế toán xóa kỳ lên lịch nhầm (chưa có hóa đơn, chỉ số, khoản phát sinh)
export async function deleteBillingPeriod(periodId: string): Promise<void> {
  await api.delete(`/billing-periods/${periodId}`)
}

// SET-01: Xem thiết lập lịch thu mặc định của tòa
export async function getBillingSettings(): Promise<BillingSettings> {
  const res = await api.get<ApiData<BillingSettings>>("/billing-settings")
  return res.data.data
}

// SET-02: Kế toán cập nhật thiết lập lịch thu mặc định
export async function updateBillingSettings(payload: UpdateBillingSettingsPayload): Promise<BillingSettings> {
  const res = await api.put<ApiData<BillingSettings>>("/billing-settings", payload)
  return res.data.data
}
