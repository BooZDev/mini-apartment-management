import { api, type ApiData } from "@/lib/api"
import type { CreatedExtraCharge, CreateExtraChargePayload } from "@/lib/types/extra-charges"

// BIL-06: Quản lý thêm khoản phát sinh vào kỳ chưa phát hành hóa đơn của phòng
export async function createExtraCharge(
  periodId: string,
  payload: CreateExtraChargePayload,
): Promise<CreatedExtraCharge> {
  const res = await api.post<ApiData<CreatedExtraCharge>>(`/billing-periods/${periodId}/extra-charges`, payload)
  return res.data.data
}

// BIL-07: Quản lý xóa khoản phát sinh trước khi phát hành
export async function deleteExtraCharge(periodId: string, extraChargeId: string): Promise<void> {
  await api.delete(`/billing-periods/${periodId}/extra-charges/${extraChargeId}`)
}
