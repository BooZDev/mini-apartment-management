import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateRefundPayload,
  CreateRefundResult,
  Refund,
  RefundCancellationRequest,
  RefundCancellationRequestsQueryParams,
  RefundsQueryParams,
} from "@/lib/types/billing"

// REF-01: Kế toán lập phiếu hoàn tiền trả thừa (bắt buộc header Idempotency-Key theo API Spec mục 2.7)
export async function createRefund(
  invoiceId: string,
  payload: CreateRefundPayload,
  idempotencyKey: string,
): Promise<CreateRefundResult> {
  const res = await api.post<ApiData<CreateRefundResult>>(
    `/invoices/${encodeURIComponent(invoiceId)}/refunds`,
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  )
  return res.data.data
}

// REF-02: Danh sách phiếu hoàn tiền (ACCOUNTANT, MANAGER, OWNER)
export async function getRefunds(params: RefundsQueryParams = {}): Promise<Paginated<Refund>> {
  const res = await api.get<Paginated<Refund>>("/refunds", {
    params: { ...params, fromDate: params.fromDate || undefined, toDate: params.toDate || undefined },
  })
  return res.data
}

// REF-03: Chi tiết phiếu hoàn tiền, dùng để xem và in
export async function getRefund(refundId: string): Promise<Refund> {
  const res = await api.get<ApiData<Refund>>(`/refunds/${encodeURIComponent(refundId)}`)
  return res.data.data
}

// Kế toán gửi yêu cầu hủy phiếu hoàn: phiếu vẫn được tính cho đến khi duyệt
export async function requestRefundCancellation(refundId: string, reason: string): Promise<RefundCancellationRequest> {
  const res = await api.post<ApiData<RefundCancellationRequest>>(
    `/refunds/${encodeURIComponent(refundId)}/cancellation-requests`,
    { reason },
  )
  return res.data.data
}

// Danh sách yêu cầu hủy phiếu hoàn (ACCOUNTANT, MANAGER, OWNER)
export async function getRefundCancellationRequests(
  params: RefundCancellationRequestsQueryParams = {},
): Promise<Paginated<RefundCancellationRequest>> {
  const res = await api.get<Paginated<RefundCancellationRequest>>("/refund-cancellation-requests", { params })
  return res.data
}

// Quản lý hoặc Chủ nhà duyệt, từ chối; không tự duyệt yêu cầu mình gửi
export async function decideRefundCancellationRequest(
  requestId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<RefundCancellationRequest> {
  const res = await api.post<ApiData<RefundCancellationRequest>>(
    `/refund-cancellation-requests/${encodeURIComponent(requestId)}/${decision}`,
    { note: note || undefined },
  )
  return res.data.data
}

// Kế toán rút lại yêu cầu của mình còn chờ duyệt
export async function withdrawRefundCancellationRequest(requestId: string): Promise<RefundCancellationRequest> {
  const res = await api.post<ApiData<RefundCancellationRequest>>(
    `/refund-cancellation-requests/${encodeURIComponent(requestId)}/withdraw`,
  )
  return res.data.data
}
