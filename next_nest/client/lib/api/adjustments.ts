import { api, type ApiData, type Paginated } from "@/lib/api"
import type { AdjustmentsQueryParams, CreateAdjustmentPayload } from "@/lib/types/adjustments"
import type { InvoiceAdjustment } from "@/lib/types/billing"

// ADJ-02: Danh sách phiếu điều chỉnh, mới nhất trước
export async function getAdjustments(params: AdjustmentsQueryParams = {}): Promise<Paginated<InvoiceAdjustment>> {
  const res = await api.get<Paginated<InvoiceAdjustment>>("/adjustments", { params })
  return res.data
}

// ADJ-01: Kế toán lập phiếu điều chỉnh cho hóa đơn đã phát hành (chờ duyệt)
export async function createAdjustment(
  invoiceId: string,
  payload: CreateAdjustmentPayload,
): Promise<InvoiceAdjustment> {
  const res = await api.post<ApiData<InvoiceAdjustment>>(
    `/invoices/${encodeURIComponent(invoiceId)}/adjustments`,
    payload,
  )
  return res.data.data
}

// ADJ-03, ADJ-04: Quản lý hoặc Chủ nhà duyệt (ghi chú không bắt buộc) hoặc từ chối (bắt buộc lý do)
/** Người lập rút lại phiếu còn chờ duyệt. */
export async function withdrawAdjustment(adjustmentId: string): Promise<InvoiceAdjustment> {
  const res = await api.post<ApiData<InvoiceAdjustment>>(`/adjustments/${encodeURIComponent(adjustmentId)}/withdraw`)
  return res.data.data
}

export async function decideAdjustment(
  adjustmentId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<InvoiceAdjustment> {
  const res = await api.post<ApiData<InvoiceAdjustment>>(
    `/adjustments/${encodeURIComponent(adjustmentId)}/${decision}`,
    { note: note || undefined },
  )
  return res.data.data
}
