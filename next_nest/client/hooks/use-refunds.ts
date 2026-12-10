"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import {
  createRefund,
  decideRefundCancellationRequest,
  getRefund,
  getRefundCancellationRequests,
  getRefunds,
  requestRefundCancellation,
  withdrawRefundCancellationRequest,
} from "@/lib/api/refunds"
import type {
  CreateRefundPayload,
  Refund,
  RefundCancellationRequestsQueryParams,
  RefundsQueryParams,
} from "@/lib/types/billing"

export const refundKeys = {
  all: ["refunds"] as const,
  list: (params: RefundsQueryParams) => ["refunds", "list", params] as const,
  detail: (refundId: string) => ["refunds", "detail", refundId] as const,
  cancellations: (params: RefundCancellationRequestsQueryParams) => ["refunds", "cancellations", params] as const,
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

/** Danh sách yêu cầu hủy phiếu hoàn. */
export function useRefundCancellationRequests(params: RefundCancellationRequestsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: refundKeys.cancellations(params),
    queryFn: () => getRefundCancellationRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Hủy phiếu hoàn đổi số đã hoàn, số trả thừa; phiếu cấn trừ còn đổi số còn nợ của hóa đơn kia: tải lại các dữ liệu liên quan. */
function useInvalidateAfterRefundCancellation() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: refundKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["payments"] }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
    ])
}

/** 409: người khác vừa đổi phiếu hoặc yêu cầu này, tải lại để thấy trạng thái mới. */
function useRefreshRefundsOnConflict() {
  const queryClient = useQueryClient()
  return (error: unknown) => {
    if (errorStatus(error) === 409) void queryClient.invalidateQueries({ queryKey: refundKeys.all })
  }
}

/** Kế toán gửi yêu cầu hủy phiếu hoàn. */
export function useRequestRefundCancellation() {
  const invalidate = useInvalidateAfterRefundCancellation()
  const refreshOnConflict = useRefreshRefundsOnConflict()
  return useMutation({
    mutationFn: ({ refundId, reason }: { refundId: string; reason: string }) => requestRefundCancellation(refundId, reason),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Quản lý hoặc Chủ nhà duyệt hoặc từ chối yêu cầu hủy phiếu hoàn. */
export function useDecideRefundCancellation() {
  const invalidate = useInvalidateAfterRefundCancellation()
  const refreshOnConflict = useRefreshRefundsOnConflict()
  return useMutation({
    mutationFn: ({ requestId, decision, note }: { requestId: string; decision: "approve" | "reject"; note?: string }) =>
      decideRefundCancellationRequest(requestId, decision, note),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Kế toán rút lại yêu cầu hủy phiếu hoàn của mình. */
export function useWithdrawRefundCancellation() {
  const invalidate = useInvalidateAfterRefundCancellation()
  const refreshOnConflict = useRefreshRefundsOnConflict()
  return useMutation({
    mutationFn: (requestId: string) => withdrawRefundCancellationRequest(requestId),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}
