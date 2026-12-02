"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getMyInvoiceDetail, getMyInvoices, getMyPayments, getMyReceipt } from "@/lib/api/tenant-billing"
import type { TenantInvoicesQuery, TenantPaymentsQuery } from "@/lib/types/tenant-billing"

export const tenantBillingKeys = {
  all: ["tenant-billing"] as const,
  invoices: (query: TenantInvoicesQuery) => ["tenant-billing", "invoices", query.page ?? 1, query.pageSize ?? 20, query.status?.join(",") ?? ""] as const,
  invoiceDetail: (invoiceId: string) => ["tenant-billing", "invoice", invoiceId] as const,
  payments: (query: TenantPaymentsQuery) => ["tenant-billing", "payments", query.page ?? 1, query.pageSize ?? 20] as const,
  receipt: (paymentId: string) => ["tenant-billing", "receipt", paymentId] as const,
}

export function useMyInvoices(query: TenantInvoicesQuery = {}, enabled = true) {
  return useQuery({
    queryKey: tenantBillingKeys.invoices(query),
    queryFn: () => getMyInvoices(query),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useMyInvoiceDetail(invoiceId: string, enabled = true) {
  return useQuery({
    queryKey: tenantBillingKeys.invoiceDetail(invoiceId),
    queryFn: () => getMyInvoiceDetail(invoiceId),
    enabled: Boolean(invoiceId) && enabled,
  })
}

export function useMyPayments(query: TenantPaymentsQuery = {}, enabled = true) {
  return useQuery({
    queryKey: tenantBillingKeys.payments(query),
    queryFn: () => getMyPayments(query),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useMyReceipt(paymentId: string | null, enabled = true) {
  return useQuery({
    queryKey: tenantBillingKeys.receipt(paymentId ?? ""),
    queryFn: () => getMyReceipt(paymentId!),
    enabled: Boolean(paymentId) && enabled,
  })
}
