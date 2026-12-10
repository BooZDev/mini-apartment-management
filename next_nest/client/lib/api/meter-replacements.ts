import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateMeterReplacementPayload,
  MeterReplacementRecord,
  MeterReplacementsQueryParams,
} from "@/lib/types/meter-reading"

export async function createMeterReplacement(payload: CreateMeterReplacementPayload): Promise<MeterReplacementRecord> {
  const res = await api.post<ApiData<MeterReplacementRecord>>("/meter-replacements", payload)
  return res.data.data
}

export async function getMeterReplacements(params: MeterReplacementsQueryParams = {}): Promise<Paginated<MeterReplacementRecord>> {
  const res = await api.get<Paginated<MeterReplacementRecord>>("/meter-replacements", {
    params: {
      status: params.status,
      roomId: params.roomId,
      period: params.period,
      meterType: params.meterType,
      page: params.page,
      pageSize: params.pageSize,
    },
  })
  return res.data
}

/** Quản lý lập phiếu rút lại phiếu còn chờ duyệt. */
export async function withdrawMeterReplacement(replacementId: string): Promise<MeterReplacementRecord> {
  const res = await api.post<ApiData<MeterReplacementRecord>>(`/meter-replacements/${replacementId}/withdraw`)
  return res.data.data
}

export async function decideMeterReplacement(
  replacementId: string,
  decision: "approve" | "reject",
  note?: string,
): Promise<MeterReplacementRecord> {
  const res = await api.post<ApiData<MeterReplacementRecord>>(`/meter-replacements/${replacementId}/${decision}`, {
    note: note?.trim() || undefined,
  })
  return res.data.data
}
