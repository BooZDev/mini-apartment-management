"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getRevenueReport } from "@/lib/api/revenue-report"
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
