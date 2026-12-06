"use client"

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { exportRevenueReport, getRevenueReport } from "@/lib/api/revenue-report"
import type { RevenueReportQuery } from "@/lib/types/revenue-report"

export const revenueReportKeys = {
  all: ["reports", "revenue"] as const,
  range: (params: RevenueReportQuery) => ["reports", "revenue", params.fromMonth, params.toMonth] as const,
}

export function useRevenueReport(params: RevenueReportQuery, enabled = true) {
  return useQuery({
    queryKey: revenueReportKeys.range(params),
    queryFn: () => getRevenueReport(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useExportRevenueReport() {
  return useMutation({ mutationFn: (params: RevenueReportQuery) => exportRevenueReport(params) })
}
