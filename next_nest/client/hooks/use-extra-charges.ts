"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorMessage } from "@/lib/api"
import { createExtraCharge, deleteExtraCharge } from "@/lib/api/extra-charges"
import type { CreateExtraChargePayload } from "@/lib/types/extra-charges"
import { billingKeys } from "./use-billing"

export function useCreateExtraCharge(periodId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateExtraChargePayload) => createExtraCharge(periodId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: billingKeys.preview(periodId) })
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
      void qc.invalidateQueries({ queryKey: billingKeys.preview(periodId) })
      toast.success("Đã xóa khoản phát sinh")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể xóa khoản phát sinh"))
    },
  })
}
