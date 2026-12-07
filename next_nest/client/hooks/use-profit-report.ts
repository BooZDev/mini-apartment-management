"use client"

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { getProfitReport } from "@/lib/api/profit-report"
import { downloadReportExcel } from "@/lib/api/report-export"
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

/** Xuất Excel báo cáo thu, chi, lợi nhuận theo khoảng tháng đang xem. */
export function useExportProfitReport() {
  return useMutation({
    mutationFn: ({ fromMonth, toMonth }: ProfitReportQuery) => downloadReportExcel("profit", { fromMonth, toMonth }),
  })
}
