import { api, type Paginated } from "@/lib/api"
import type {
  ApprovalStatus,
  CreateAdjustmentPayload,
  InvoiceAdjustmentItem,
  InvoiceSummaryItem,
} from "@/lib/types/adjustments"

type Envelope<T> = { data: T }

export async function fetchInvoicesForAdjustment(): Promise<InvoiceSummaryItem[]> {
  const { data } = await api.get<Paginated<InvoiceSummaryItem>>("/invoices", {
    params: { page: 1, pageSize: 100 },
  })
  return data.data
}

export async function fetchAdjustments(params?: {
  status?: ApprovalStatus
  invoiceId?: string
}): Promise<InvoiceAdjustmentItem[]> {
  const { data } = await api.get<Paginated<InvoiceAdjustmentItem>>("/adjustments", {
    params: { page: 1, pageSize: 100, status: params?.status, invoiceId: params?.invoiceId },
  })
  return data.data
}

export async function createAdjustment(
  invoiceId: string,
  payload: CreateAdjustmentPayload,
): Promise<InvoiceAdjustmentItem> {
  const { data } = await api.post<Envelope<InvoiceAdjustmentItem>>(
    `/invoices/${invoiceId}/adjustments`,
    payload,
  )
  return data.data
}

export async function approveAdjustment(
  adjustmentId: string,
  note?: string | null,
): Promise<InvoiceAdjustmentItem> {
  const { data } = await api.post<Envelope<InvoiceAdjustmentItem>>(
    `/adjustments/${adjustmentId}/approve`,
    note ? { note } : {},
  )
  return data.data
}

export async function rejectAdjustment(
  adjustmentId: string,
  note: string,
): Promise<InvoiceAdjustmentItem> {
  const { data } = await api.post<Envelope<InvoiceAdjustmentItem>>(
    `/adjustments/${adjustmentId}/reject`,
    { note },
  )
  return data.data
}
