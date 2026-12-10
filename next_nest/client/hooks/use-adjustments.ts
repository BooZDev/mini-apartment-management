"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import { createAdjustment, decideAdjustment, getAdjustments, withdrawAdjustment } from "@/lib/api/adjustments"
import type { AdjustmentsQueryParams, CreateAdjustmentPayload } from "@/lib/types/adjustments"
import { invoiceKeys } from "./use-invoices"
import { paymentKeys } from "./use-payments"

export const adjustmentKeys = {
  all: ["adjustments"] as const,
  list: (params: AdjustmentsQueryParams) => ["adjustments", "list", params] as const,
}

/** Danh sách phiếu điều chỉnh (ADJ-02). */
export function useAdjustments(params: AdjustmentsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: adjustmentKeys.list(params),
    queryFn: () => getAdjustments(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Phiếu điều chỉnh hiện trong chi tiết hóa đơn; khi duyệt, số phải trả và công nợ đổi theo. */
function useInvalidateAfterAdjustment() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adjustmentKeys.all }),
      queryClient.invalidateQueries({ queryKey: invoiceKeys.all }),
      queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
    ])
}

/** 409: người khác vừa xử lý phiếu hoặc số phải trả của hóa đơn đã đổi, tải lại để thấy trạng thái mới. */
function useRefreshOnConflict() {
  const queryClient = useQueryClient()
  return (error: unknown) => {
    if (errorStatus(error) !== 409) return
    void queryClient.invalidateQueries({ queryKey: adjustmentKeys.all })
    void queryClient.invalidateQueries({ queryKey: invoiceKeys.all })
  }
}

/** Kế toán lập phiếu điều chỉnh (ADJ-01). */
export function useCreateAdjustment() {
  const invalidate = useInvalidateAfterAdjustment()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: ({ invoiceId, payload }: { invoiceId: string; payload: CreateAdjustmentPayload }) =>
      createAdjustment(invoiceId, payload),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Người lập rút lại phiếu điều chỉnh còn chờ duyệt. */
export function useWithdrawAdjustment() {
  const invalidate = useInvalidateAfterAdjustment()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: (adjustmentId: string) => withdrawAdjustment(adjustmentId),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Quản lý hoặc Chủ nhà duyệt (ADJ-03) hoặc từ chối (ADJ-04) phiếu điều chỉnh. */
export function useDecideAdjustment() {
  const invalidate = useInvalidateAfterAdjustment()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: ({
      adjustmentId,
      decision,
      note,
    }: {
      adjustmentId: string
      decision: "approve" | "reject"
      note?: string
    }) => decideAdjustment(adjustmentId, decision, note),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}
