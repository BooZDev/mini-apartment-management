import { api, type ApiData, type Paginated } from "@/lib/api"
import type { BillingPeriod, MeterReadingRow, MeterType, SaveMeterReadingItem } from "@/lib/types/meter-reading"

export async function getBillingPeriods(): Promise<BillingPeriod[]> {
  const periods: BillingPeriod[] = []
  let page = 1
  let totalPages = 1

  do {
    const response = await api.get<Paginated<BillingPeriod>>("/billing-periods", {
      params: { page, pageSize: 100 },
    })
    periods.push(...response.data.data)
    totalPages = response.data.meta.totalPages
    page += 1
  } while (page <= totalPages)

  return periods
}

export async function getMeterReadings(
  period: string,
  meterType?: MeterType,
): Promise<MeterReadingRow[]> {
  const response = await api.get<ApiData<MeterReadingRow[]>>("/meter-readings", {
    params: { period, meterType },
  })
  return response.data.data
}

export async function saveMeterReadings(period: string, items: SaveMeterReadingItem[]) {
  const response = await api.put<ApiData<MeterReadingRow[]>>("/meter-readings", { period, items })
  return response.data.data
}
