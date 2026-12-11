import { api, type ApiData, type Paginated } from "@/lib/api"
import type { Invoice, InvoicesQueryParams, InvoiceSummary } from "@/lib/types/billing"

// Danh sách hóa đơn
export async function getInvoices(params: InvoicesQueryParams = {}): Promise<Paginated<InvoiceSummary>> {
  const res = await api.get<Paginated<InvoiceSummary>>("/invoices", {
    params: {
      ...params,
      q: params.q?.trim() || undefined,
      status: params.status && params.status.length > 0 ? params.status.join(",") : undefined,
    },
  })
  return res.data
}

// Chi tiết hóa đơn
export async function getInvoice(invoiceId: string): Promise<Invoice> {
  const res = await api.get<ApiData<Invoice>>(`/invoices/${invoiceId}`)
  return res.data.data
}
