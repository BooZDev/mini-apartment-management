import { api, type Paginated } from "@/lib/api"
import type {
  BillingPeriodItem,
  BillingPeriodPreview,
  CreatedExtraCharge,
  CreateExtraChargePayload,
} from "@/lib/types/extra-charges"

type Envelope<T> = { data: T }

export async function fetchBillingPeriods(): Promise<BillingPeriodItem[]> {
  const { data } = await api.get<Paginated<BillingPeriodItem>>("/billing-periods", {
    params: { page: 1, pageSize: 50 },
  })
  return data.data
}

export async function fetchBillingPeriodPreview(periodId: string): Promise<BillingPeriodPreview> {
  const { data } = await api.get<Envelope<BillingPeriodPreview>>(
    `/billing-periods/${periodId}/preview`,
  )
  return data.data
}

export async function createExtraCharge(
  periodId: string,
  payload: CreateExtraChargePayload,
): Promise<CreatedExtraCharge> {
  const { data } = await api.post<Envelope<CreatedExtraCharge>>(
    `/billing-periods/${periodId}/extra-charges`,
    payload,
  )
  return data.data
}

export async function deleteExtraCharge(periodId: string, extraChargeId: string): Promise<void> {
  await api.delete(`/billing-periods/${periodId}/extra-charges/${extraChargeId}`)
}
