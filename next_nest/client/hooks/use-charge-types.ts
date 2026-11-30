"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, type ApiData } from "@/lib/api"

export type CalculationMethod = "METER" | "PER_PERSON" | "PER_ROOM" | "PER_VEHICLE"
export type MeterType = "ELECTRICITY" | "WATER"

export type ChargePrice = {
  id: string
  chargeTypeId: string
  unitPrice: number
  effectiveFrom: string
  isUsed: boolean
  createdBy: { id: string; fullName: string }
  createdAt: string
}

export type ChargeType = {
  id: string
  name: string
  calculationMethod: CalculationMethod | "CONTRACT_RENT" | "MANUAL"
  meterType: MeterType | null
  unit: string
  isMandatory: boolean
  isActive: boolean
  currentPrice: ChargePrice | null
}

export type CreateChargeTypePayload = {
  name: string
  calculationMethod: CalculationMethod
  meterType?: MeterType
  initialPrice: { unitPrice: number; effectiveFrom: string }
}

export type CreatePricePayload = {
  unitPrice: number
  effectiveFrom: string
}

export const chargeTypeKeys = {
  all: ["charge-types"] as const,
  prices: (chargeTypeId: string) => ["charge-types", chargeTypeId, "prices"] as const,
}

// CHG-01: `isActive` không truyền là lấy cả khoản đang áp dụng và đã ngừng
export function useChargeTypes(isActive?: boolean) {
  return useQuery({
    queryKey: [...chargeTypeKeys.all, { isActive }] as const,
    queryFn: async () => {
      const response = await api.get<ApiData<ChargeType[]>>("/charge-types", { params: { isActive } })
      return response.data.data
    },
  })
}

export function useChargePrices(chargeTypeId: string | null) {
  return useQuery({
    queryKey: chargeTypeKeys.prices(chargeTypeId ?? ""),
    queryFn: async () => {
      const response = await api.get<ApiData<ChargePrice[]>>(`/charge-types/${chargeTypeId}/prices`)
      return response.data.data
    },
    enabled: Boolean(chargeTypeId),
  })
}

export function useCreateChargeType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateChargeTypePayload) => {
      const response = await api.post<ApiData<ChargeType>>("/charge-types", payload)
      return response.data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chargeTypeKeys.all }),
  })
}

export function useCreateChargePrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ chargeTypeId, payload }: { chargeTypeId: string; payload: CreatePricePayload }) => {
      const response = await api.post<ApiData<ChargePrice>>(`/charge-types/${chargeTypeId}/prices`, payload)
      return response.data.data
    },
    onSuccess: (_price, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chargeTypeKeys.all }),
        queryClient.invalidateQueries({ queryKey: chargeTypeKeys.prices(variables.chargeTypeId) }),
      ]),
  })
}

export function useDeleteChargePrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ chargeTypeId, priceId }: { chargeTypeId: string; priceId: string }) => {
      await api.delete(`/charge-types/${chargeTypeId}/prices/${priceId}`)
    },
    onSuccess: (_result, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: chargeTypeKeys.all }),
        queryClient.invalidateQueries({ queryKey: chargeTypeKeys.prices(variables.chargeTypeId) }),
      ]),
  })
}

// CHG-03: chỉ gửi trường cần đổi; cách tính chỉ đổi được khi khoản thu chưa dùng trong hóa đơn
export type UpdateChargeTypePayload = {
  name?: string
  unit?: string
  isMandatory?: boolean
  isActive?: boolean
  calculationMethod?: CalculationMethod
  meterType?: MeterType | null
}

export function useUpdateChargeType() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ chargeTypeId, payload }: { chargeTypeId: string; payload: UpdateChargeTypePayload }) => {
      const response = await api.patch<ApiData<ChargeType>>(`/charge-types/${chargeTypeId}`, payload)
      return response.data.data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chargeTypeKeys.all }),
  })
}
