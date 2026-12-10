"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import { getRoomOccupants } from "@/lib/api/occupants"
import {
  createPayment,
  decideCancellationRequest,
  getCancellationRequests,
  getPayment,
  getPaymentInvoice,
  getPaymentInvoices,
  getPayments,
  requestPaymentCancellation,
  withdrawCancellationRequest,
} from "@/lib/api/payments"
import type { OccupantBasicSummary, OccupantFullSummary } from "@/lib/types/occupants"
import type {
  CancellationRequestsQueryParams,
  CreatePaymentPayload,
  PaymentInvoicesQueryParams,
  PaymentsQueryParams,
} from "@/lib/types/payments"

export type InvoicePayerList = {
  occupants: (OccupantBasicSummary | OccupantFullSummary)[]
  includesMovedOut: boolean
}

export const paymentKeys = {
  all: ["payments"] as const,
  list: (params: PaymentsQueryParams) => ["payments", "list", params] as const,
  detail: (paymentId: string) => ["payments", "detail", paymentId] as const,
  invoices: (params: PaymentInvoicesQueryParams) => ["payments", "invoices", params] as const,
  invoice: (invoiceId: string) => ["payments", "invoice", invoiceId] as const,
  payers: (roomId: string, contractId: string) => ["payments", "payers", roomId, contractId] as const,
  cancellations: (params: CancellationRequestsQueryParams) => ["payments", "cancellations", params] as const,
}

/** Danh sách thanh toán (PAY-02). */
export function usePayments(params: PaymentsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: () => getPayments(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Chi tiết một giao dịch thanh toán (PAY-03). */
export function usePayment(paymentId: string | null, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.detail(paymentId ?? ""),
    queryFn: () => getPayment(paymentId!),
    enabled: enabled && Boolean(paymentId),
  })
}

/** Tìm và chọn hóa đơn khi ghi nhận thanh toán (INV-01). */
export function usePaymentInvoices(params: PaymentInvoicesQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.invoices(params),
    queryFn: () => getPaymentInvoices(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/**
 * Chi tiết hóa đơn được chọn (INV-02).
 * Luôn tải lại để phản ánh số còn nợ mới nhất sau phiếu điều chỉnh duyệt (AC-18-10)
 * hoặc thanh toán vừa phát sinh từ kế toán khác (AC-18-09).
 */
export function usePaymentInvoice(invoiceId: string | null, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.invoice(invoiceId ?? ""),
    queryFn: () => getPaymentInvoice(invoiceId!),
    enabled: enabled && Boolean(invoiceId),
    staleTime: 0,
  })
}

/**
 * Danh sách người ở thuộc hợp đồng của hóa đơn (OCC-01, BR-28).
 * Ưu tiên người đang ở; nếu hợp đồng đã thanh lý (mọi người ở đã rời đi) thì tự tải lại với includeMovedOut=true
 * để Kế toán vẫn chọn được người đứng tên hoặc người ở của hợp đồng đó.
 */
export function useInvoicePayers(roomId: string | null, contractId: string | null, enabled = true) {
  return useQuery<InvoicePayerList>({
    queryKey: paymentKeys.payers(roomId ?? "", contractId ?? ""),
    queryFn: async () => {
      const active = await getRoomOccupants(roomId!, {
        contractId: contractId!,
        includeMovedOut: false,
      })
      if (active.length > 0) {
        return { occupants: active, includesMovedOut: false }
      }
      const all = await getRoomOccupants(roomId!, {
        contractId: contractId!,
        includeMovedOut: true,
      })
      return { occupants: all, includesMovedOut: all.length > 0 }
    },
    enabled: enabled && Boolean(roomId) && Boolean(contractId),
  })
}

/** Ghi nhận thanh toán (PAY-01, bắt buộc Idempotency-Key). */
export function useCreatePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreatePaymentPayload
      idempotencyKey: string
    }) => createPayment(payload, idempotencyKey),
    onSuccess: (result) => {
      queryClient.setQueryData(paymentKeys.detail(result.payment.id), result.payment)
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
      ])
    },
  })
}

/** Danh sách yêu cầu hủy thanh toán (PAY-06). */
export function useCancellationRequests(params: CancellationRequestsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.cancellations(params),
    queryFn: () => getCancellationRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Gửi, duyệt hoặc từ chối hủy làm đổi trạng thái phiếu thu và công nợ hóa đơn: tải lại các dữ liệu liên quan. */
function useInvalidateAfterCancellation() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
    ])
}

/** 409: người khác vừa đổi phiếu hoặc yêu cầu này, tải lại để thấy trạng thái mới. */
function useRefreshOnConflict() {
  const queryClient = useQueryClient()
  return (error: unknown) => {
    if (errorStatus(error) === 409) void queryClient.invalidateQueries({ queryKey: paymentKeys.all })
  }
}

/** Kế toán gửi yêu cầu hủy thanh toán (PAY-05). */
export function useRequestPaymentCancellation() {
  const invalidate = useInvalidateAfterCancellation()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      requestPaymentCancellation(paymentId, reason),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Kế toán rút lại yêu cầu hủy của mình còn chờ duyệt. */
export function useWithdrawCancellationRequest() {
  const invalidate = useInvalidateAfterCancellation()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: (requestId: string) => withdrawCancellationRequest(requestId),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}

/** Quản lý hoặc Chủ nhà duyệt (PAY-07) hoặc từ chối (PAY-08) yêu cầu hủy. */
export function useDecideCancellationRequest() {
  const invalidate = useInvalidateAfterCancellation()
  const refreshOnConflict = useRefreshOnConflict()
  return useMutation({
    mutationFn: ({
      requestId,
      decision,
      note,
    }: {
      requestId: string
      decision: "approve" | "reject"
      note?: string
    }) => decideCancellationRequest(requestId, decision, note),
    onSuccess: invalidate,
    onError: refreshOnConflict,
  })
}
