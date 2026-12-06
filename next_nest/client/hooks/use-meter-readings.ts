"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { getBillingPeriods, getMeterReadings, saveMeterReadings } from "@/lib/api/meter-readings"
import type { MeterType, SaveMeterReadingItem } from "@/lib/types/meter-reading"

export const meterReadingKeys = {
  all: ["meter-readings"] as const,
  periods: ["billing-periods"] as const,
  period: (period: string) => ["meter-readings", period] as const,
}

export function useBillingPeriods() {
  return useQuery({
    queryKey: meterReadingKeys.periods,
    queryFn: getBillingPeriods,
  })
}

export function useMeterReadings(period: string | null, meterType?: MeterType) {
  return useQuery({
    queryKey: [...meterReadingKeys.period(period ?? ""), meterType ?? "ALL"],
    queryFn: () => getMeterReadings(period as string, meterType),
    enabled: Boolean(period),
  })
}

export function useSaveMeterReadings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ period, items }: { period: string; items: SaveMeterReadingItem[] }) =>
      saveMeterReadings(period, items),
    onSuccess: (_rows, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: meterReadingKeys.period(variables.period) }),
        queryClient.invalidateQueries({ queryKey: meterReadingKeys.periods }),
      ]),
  })
}
