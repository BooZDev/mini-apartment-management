"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { errorMessage } from "@/lib/api"
import {
  approveAdjustment,
  createAdjustment,
  fetchAdjustments,
  fetchInvoicesForAdjustment,
  rejectAdjustment,
} from "@/lib/api/adjustments"
import type { ApprovalStatus, CreateAdjustmentPayload } from "@/lib/types/adjustments"

export const adjustmentKeys = {
  invoices: ["adjustments", "invoices"] as const,
  list: (status?: ApprovalStatus) => ["adjustments", { status: status ?? "ALL" }] as const,
}

export function useInvoicesForAdjustment(enabled = true) {
  return useQuery({
    queryKey: adjustmentKeys.invoices,
    queryFn: fetchInvoicesForAdjustment,
    enabled,
  })
}

export function useAdjustments(status?: ApprovalStatus, enabled = true) {
  return useQuery({
    queryKey: adjustmentKeys.list(status),
    queryFn: () => fetchAdjustments({ status }),
    enabled,
  })
}

export function useCreateAdjustment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ invoiceId, payload }: { invoiceId: string; payload: CreateAdjustmentPayload }) =>
      createAdjustment(invoiceId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["adjustments"] })
      toast.success("Đã lập phiếu điều chỉnh (chờ duyệt)")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể lập phiếu điều chỉnh"))
    },
  })
}

export function useApproveAdjustment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ adjustmentId, note }: { adjustmentId: string; note?: string | null }) =>
      approveAdjustment(adjustmentId, note),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["adjustments"] })
      void qc.invalidateQueries({ queryKey: ["invoices"] })
      toast.success("Đã duyệt phiếu điều chỉnh và cập nhật hóa đơn")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể duyệt phiếu điều chỉnh"))
    },
  })
}

export function useRejectAdjustment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ adjustmentId, note }: { adjustmentId: string; note: string }) =>
      rejectAdjustment(adjustmentId, note),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["adjustments"] })
      toast.success("Đã từ chối phiếu điều chỉnh")
    },
    onError: (err) => {
      toast.error(errorMessage(err, "Không thể từ chối phiếu điều chỉnh"))
    },
  })
}
