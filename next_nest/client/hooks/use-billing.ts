"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  createBillingPeriod,
  deleteBillingPeriod,
  getBillingPeriod,
  getBillingPeriods,
  getBillingSettings,
  issueBillingPeriod,
  previewBillingPeriod,
  updateBillingPeriod,
  updateBillingSettings,
} from "@/lib/api/billing"
import type {
  BillingPeriodsQueryParams,
  CreateBillingPeriodPayload,
  IssueInvoicesPayload,
  UpdateBillingPeriodPayload,
  UpdateBillingSettingsPayload,
} from "@/lib/types/billing"
import { invoiceKeys } from "./use-invoices"

export const billingKeys = {
  all: ["billing"] as const,
  periods: () => ["billing", "periods"] as const,
  periodList: (params: BillingPeriodsQueryParams) => ["billing", "periods", "list", params] as const,
  periodDetail: (periodId: string) => ["billing", "periods", "detail", periodId] as const,
  preview: (periodId: string) => ["billing", "periods", "preview", periodId] as const,
  settings: () => ["billing", "settings"] as const,
}

export function useBillingPeriods(params: BillingPeriodsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: billingKeys.periodList(params),
    queryFn: () => getBillingPeriods(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useBillingPeriod(periodId: string | null, enabled = true) {
  return useQuery({
    queryKey: billingKeys.periodDetail(periodId ?? ""),
    queryFn: () => getBillingPeriod(periodId!),
    enabled: enabled && Boolean(periodId),
  })
}

export function useBillingSettings(enabled = true) {
  return useQuery({
    queryKey: billingKeys.settings(),
    queryFn: getBillingSettings,
    enabled,
  })
}

export function useBillingPreview(periodId: string | null, enabled = true) {
  return useQuery({
    queryKey: billingKeys.preview(periodId ?? ""),
    queryFn: () => previewBillingPeriod(periodId!),
    enabled: enabled && Boolean(periodId),
    staleTime: 0,
  })
}

export function useCreateBillingPeriod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateBillingPeriodPayload) => createBillingPeriod(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: billingKeys.periods() }),
  })
}

export function useUpdateBillingPeriod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ periodId, payload }: { periodId: string; payload: UpdateBillingPeriodPayload }) =>
      updateBillingPeriod(periodId, payload),
    onSuccess: (period) => {
      queryClient.setQueryData(billingKeys.periodDetail(period.id), period)
      return queryClient.invalidateQueries({ queryKey: billingKeys.periods() })
    },
  })
}

export function useDeleteBillingPeriod() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (periodId: string) => deleteBillingPeriod(periodId),
    onSuccess: (_result, periodId) => {
      queryClient.removeQueries({ queryKey: billingKeys.periodDetail(periodId) })
      return queryClient.invalidateQueries({ queryKey: billingKeys.periods() })
    },
  })
}

export function useUpdateBillingSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateBillingSettingsPayload) => updateBillingSettings(payload),
    onSuccess: (settings) => {
      queryClient.setQueryData(billingKeys.settings(), settings)
    },
  })
}

export function useIssueInvoices() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      periodId,
      payload,
      idempotencyKey,
    }: {
      periodId: string
      payload?: IssueInvoicesPayload
      idempotencyKey?: string
    }) => issueBillingPeriod(periodId, payload, idempotencyKey),
    onSuccess: (_result, variables) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: billingKeys.periods() }),
        queryClient.invalidateQueries({ queryKey: billingKeys.preview(variables.periodId) }),
        queryClient.invalidateQueries({ queryKey: invoiceKeys.all }),
      ]),
  })
}
