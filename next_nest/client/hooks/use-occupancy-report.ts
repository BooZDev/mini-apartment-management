"use client"

import { useQuery } from "@tanstack/react-query"
import { getOccupancyReport } from "@/lib/api/occupancy-report"

export function useOccupancyReport(expiringWithinDays: number, userId: string) {
  return useQuery({
    queryKey: ["reports", "occupancy", userId, expiringWithinDays],
    queryFn: () => getOccupancyReport(expiringWithinDays),
  })
}
