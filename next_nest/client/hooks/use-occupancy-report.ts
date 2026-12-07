"use client"

import { useMutation, useQuery } from "@tanstack/react-query"
import { getOccupancyReport } from "@/lib/api/occupancy-report"
import { downloadReportExcel } from "@/lib/api/report-export"

export function useOccupancyReport(expiringWithinDays: number, userId: string) {
  return useQuery({
    queryKey: ["reports", "occupancy", userId, expiringWithinDays],
    queryFn: () => getOccupancyReport(expiringWithinDays),
  })
}

/** Xuất Excel báo cáo lấp đầy theo số ngày hết hạn đang xem. */
export function useExportOccupancyReport() {
  return useMutation({
    mutationFn: (expiringWithinDays: number) => downloadReportExcel("occupancy", { expiringWithinDays }),
  })
}
