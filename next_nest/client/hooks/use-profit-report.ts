"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getProfitReport } from "@/lib/api/profit-report"
import type { ProfitReportQuery } from "@/lib/types/profit-report"

export const profitReportKeys = {
  all: ["reports", "profit"] as const,
  range: (params: ProfitReportQuery) => ["reports", "profit", params.fromMonth, params.toMonth] as const,
}

export function useProfitReport(params: ProfitReportQuery, enabled = true) {
  return useQuery({
    queryKey: profitReportKeys.range(params),
    queryFn: () => getProfitReport(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}
