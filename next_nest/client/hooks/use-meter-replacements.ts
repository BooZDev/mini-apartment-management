"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import {
  createMeterReplacement,
  decideMeterReplacement,
  getMeterReplacements,
  withdrawMeterReplacement,
} from "@/lib/api/meter-replacements"
import type { MeterReplacementsQueryParams } from "@/lib/types/meter-reading"
import { meterReadingKeys } from "./use-meter-readings"

export const meterReplacementKeys = {
  all: ["meter-replacements"] as const,
  list: (params: MeterReplacementsQueryParams) => ["meter-replacements", "list", params] as const,
}

/** MTR-04 danh sách phiếu thay công tơ. */
export function useMeterReplacements(params: MeterReplacementsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: meterReplacementKeys.list(params),
    queryFn: () => getMeterReplacements(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Phiếu đổi được hay không ghi chỉ số của kỳ, nên mọi thay đổi đều làm mới cả bảng ghi chỉ số. */
function useRefreshReplacements() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: meterReplacementKeys.all }),
      queryClient.invalidateQueries({ queryKey: meterReadingKeys.all }),
    ])
}

/** MTR-03 Quản lý lập phiếu; 409 (đã có phiếu, kỳ đã khóa) thì tải lại để thấy trạng thái mới. */
export function useCreateMeterReplacement() {
  const refresh = useRefreshReplacements()
  return useMutation({
    mutationFn: createMeterReplacement,
    onSuccess: refresh,
    onError: (error) => {
      if (errorStatus(error) === 409) void refresh()
    },
  })
}

/** Quản lý lập phiếu rút lại phiếu còn chờ duyệt: kỳ đó ghi chỉ số lại như bình thường. */
export function useWithdrawMeterReplacement() {
  const refresh = useRefreshReplacements()
  return useMutation({
    mutationFn: (replacementId: string) => withdrawMeterReplacement(replacementId),
    onSuccess: refresh,
    onError: (error) => {
      if (errorStatus(error) === 409) void refresh()
    },
  })
}

/** MTR-05 duyệt, MTR-06 từ chối phiếu (Chủ nhà). */
export function useDecideMeterReplacement() {
  const refresh = useRefreshReplacements()
  return useMutation({
    mutationFn: ({ replacementId, decision, note }: { replacementId: string; decision: "approve" | "reject"; note?: string }) =>
      decideMeterReplacement(replacementId, decision, note),
    onSuccess: refresh,
    onError: (error) => {
      if (errorStatus(error) === 409) void refresh()
    },
  })
}
