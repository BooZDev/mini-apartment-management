"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import { createRefund, getRefund, getRefunds } from "@/lib/api/refunds"
import type { CreateRefundPayload, Refund, RefundsQueryParams } from "@/lib/types/billing"

export const refundKeys = {
  all: ["refunds"] as const,
  list: (params: RefundsQueryParams) => ["refunds", "list", params] as const,
  detail: (refundId: string) => ["refunds", "detail", refundId] as const,
}

/** Danh sách phiếu hoàn tiền (REF-02). */
export function useRefunds(params: RefundsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: refundKeys.list(params),
    queryFn: () => getRefunds(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Chi tiết phiếu hoàn tiền (REF-03); hiện ngay dòng đã có trong danh sách trong lúc tải bản mới nhất. */
export function useRefund(refundId: string | null, enabled = true, placeholder?: Refund) {
  return useQuery({
    queryKey: refundKeys.detail(refundId ?? ""),
    queryFn: () => getRefund(refundId!),
    enabled: enabled && Boolean(refundId),
    placeholderData: placeholder,
  })
}

/**
 * Lập phiếu hoàn tiền (REF-01). Thành công hoặc 409 (người khác vừa hoàn, vừa trả hóa đơn được cấn trừ) đều tải lại
 * hóa đơn: số trả thừa, số còn nợ đổi; cấn trừ còn sinh khoản thanh toán ở hóa đơn kia.
 */
export function useCreateRefund() {
  const queryClient = useQueryClient()
  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: refundKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["payments"] }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
    ])
  return useMutation({
    mutationFn: ({
      invoiceId,
      payload,
      idempotencyKey,
    }: {
      invoiceId: string
      payload: CreateRefundPayload
      idempotencyKey: string
    }) => createRefund(invoiceId, payload, idempotencyKey),
    onSuccess: invalidate,
    onError: (error) => {
      if (errorStatus(error) === 409) void invalidate()
    },
  })
}
