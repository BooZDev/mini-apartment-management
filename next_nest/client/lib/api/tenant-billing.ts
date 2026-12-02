import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  TenantInvoiceDetail,
  TenantInvoicesQuery,
  TenantInvoiceSummary,
  TenantPayment,
  TenantPaymentsQuery,
  TenantReceipt,
} from "@/lib/types/tenant-billing"

/** TEN-02: Danh sách hóa đơn của người thuê hiện tại. */
export async function getMyInvoices(query: TenantInvoicesQuery = {}): Promise<Paginated<TenantInvoiceSummary>> {
  const params: Record<string, string | number> = {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  }
  if (query.status?.length) {
    params.status = query.status.join(",")
  }
  const res = await api.get<Paginated<TenantInvoiceSummary>>("/me/invoices", { params })
  return res.data
}

/** TEN-03: Chi tiết một hóa đơn của người thuê hiện tại. */
export async function getMyInvoiceDetail(invoiceId: string): Promise<TenantInvoiceDetail> {
  const res = await api.get<ApiData<TenantInvoiceDetail>>(`/me/invoices/${invoiceId}`)
  return res.data.data
}

/** TEN-04: Lịch sử thanh toán của người thuê hiện tại. */
export async function getMyPayments(query: TenantPaymentsQuery = {}): Promise<Paginated<TenantPayment>> {
  const res = await api.get<Paginated<TenantPayment>>("/me/payments", {
    params: {
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    },
  })
  return res.data
}

/** TEN-05: Biên lai của một giao dịch thanh toán thuộc người thuê hiện tại. */
export async function getMyReceipt(paymentId: string): Promise<TenantReceipt> {
  const res = await api.get<ApiData<TenantReceipt>>(`/me/payments/${paymentId}/receipt`)
  return res.data.data
}
