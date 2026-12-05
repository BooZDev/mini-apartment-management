"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getInvoice, getInvoices } from "@/lib/api/invoices"
import type { InvoicesQueryParams } from "@/lib/types/billing"

export const invoiceKeys = {
  all: ["invoices"] as const,
  list: (params: InvoicesQueryParams) => ["invoices", "list", params] as const,
  detail: (invoiceId: string) => ["invoices", "detail", invoiceId] as const,
}

export function useInvoices(params: InvoicesQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: invoiceKeys.list(params),
    queryFn: () => getInvoices(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useInvoice(invoiceId: string | null, enabled = true) {
  return useQuery({
    queryKey: invoiceKeys.detail(invoiceId ?? ""),
    queryFn: () => getInvoice(invoiceId!),
    enabled: enabled && Boolean(invoiceId),
  })
}
