"use client"

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query"
import { exportDebtReport, getDebtReport } from "@/lib/api/debt-report"
import type { DebtReportQuery } from "@/lib/types/debt-report"

export const debtReportKeys = {
  all: ["reports", "debts"] as const,
  list: (params: DebtReportQuery) => ["reports", "debts", params] as const,
}

export function useDebtReport(params: DebtReportQuery, enabled = true) {
  return useQuery({
    queryKey: debtReportKeys.list(params),
    queryFn: () => getDebtReport(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useExportDebtReport() {
  return useMutation({ mutationFn: exportDebtReport })
}
