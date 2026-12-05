import { api, type ApiData, type Paginated } from "@/lib/api"
import type { TenantReceipt } from "@/lib/types/tenant-billing"
import type {
  CreatePaymentPayload,
  CreatePaymentResult,
  Payment,
  PaymentInvoiceDetail,
  PaymentInvoicesQueryParams,
  PaymentInvoiceSummary,
  PaymentsQueryParams,
} from "@/lib/types/payments"

// PAY-02: Danh sách thanh toán (ACCOUNTANT, MANAGER, OWNER)
export async function getPayments(params: PaymentsQueryParams = {}): Promise<Paginated<Payment>> {
  const res = await api.get<Paginated<Payment>>("/payments", {
    params: {
      ...params,
      fromDate: params.fromDate || undefined,
      toDate: params.toDate || undefined,
    },
  })
  return res.data
}

// PAY-03: Chi tiết thanh toán (ACCOUNTANT, MANAGER, OWNER)
export async function getPayment(paymentId: string): Promise<Payment> {
  const res = await api.get<ApiData<Payment>>(`/payments/${paymentId}`)
  return res.data.data
}

// PAY-01: Kế toán ghi nhận thanh toán (bắt buộc header Idempotency-Key theo API Spec mục 2.7)
export async function createPayment(
  payload: CreatePaymentPayload,
  idempotencyKey: string,
): Promise<CreatePaymentResult> {
  const res = await api.post<ApiData<CreatePaymentResult>>("/payments", payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  })
  return res.data.data
}

// INV-01: Danh sách hóa đơn phục vụ tìm/chọn hóa đơn khi ghi nhận thanh toán
export async function getPaymentInvoices(
  params: PaymentInvoicesQueryParams = {},
): Promise<Paginated<PaymentInvoiceSummary>> {
  const res = await api.get<Paginated<PaymentInvoiceSummary>>("/invoices", {
    params: {
      ...params,
      q: params.q?.trim() || undefined,
      status: params.status && params.status.length > 0 ? params.status.join(",") : undefined,
    },
  })
  return res.data
}

// INV-02: Chi tiết hóa đơn (lấy số phải trả, đã trả, còn nợ mới nhất gồm cả phiếu điều chỉnh đã duyệt)
export async function getPaymentInvoice(invoiceId: string): Promise<PaymentInvoiceDetail> {
  const res = await api.get<ApiData<PaymentInvoiceDetail>>(`/invoices/${invoiceId}`)
  return res.data.data
}

// PAY-04: biên lai dành cho Kế toán và Quản lý.
export async function getPaymentReceipt(paymentId: string): Promise<TenantReceipt> {
  const res = await api.get<ApiData<TenantReceipt>>(`/payments/${encodeURIComponent(paymentId)}/receipt`)
  return res.data.data
}
