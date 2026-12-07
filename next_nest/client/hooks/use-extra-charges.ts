"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorMessage } from "@/lib/api"
import {
  createExtraCharge,
  deleteExtraCharge,
  fetchBillingPeriodPreview,
  fetchBillingPeriods,
} from "@/lib/api/extra-charges"
import type { CreateExtraChargePayload } from "@/lib/types/extra-charges"

export const extraChargeKeys = {
  periods: ["extra-charges", "billing-periods"] as const,
  preview: (periodId: string) => ["extra-charges", "preview", periodId] as const,
}

export function useExtraChargePeriods(enabled = true) {
  return useQuery({
    queryKey: extraChargeKeys.periods,
    queryFn: fetchBillingPeriods,
    enabled,
  })
}

export function useExtraChargePreview(periodId: string | null, enabled = true) {
  return useQuery({
    queryKey: extraChargeKeys.preview(periodId ?? ""),
    queryFn: () => fetchBillingPeriodPreview(periodId!),
    enabled: Boolean(periodId) && enabled,
  })
}

export function useCreateExtraCharge(periodId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExtraChargePayload) => createExtraCharge(periodId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: extraChargeKeys.preview(periodId) })
      toast.success("Đã thêm khoản phát sinh vào kỳ hóa đơn")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể thêm khoản phát sinh"))
    },
  })
}

export function useDeleteExtraCharge(periodId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (extraChargeId: string) => deleteExtraCharge(periodId, extraChargeId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: extraChargeKeys.preview(periodId) })
      toast.success("Đã xóa khoản phát sinh")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể xóa khoản phát sinh"))
    },
  })
}
