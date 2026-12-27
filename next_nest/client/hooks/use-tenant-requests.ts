"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorStatus } from "@/lib/api"
import {
  approveTenantRequest,
  createTenantRequest,
  getMySelectableOccupants,
  getMyTenantRequests,
  getTenantRequest,
  getTenantRequests,
  rejectTenantRequest,
  updateMaintenanceStatus,
} from "@/lib/api/tenant-requests"
import type { MaintenanceTargetStatus, TenantRequestsQueryParams } from "@/lib/types/tenant-requests"

export const tenantRequestKeys = {
  all: ["tenant-requests"] as const,
  mine: (params: TenantRequestsQueryParams) => ["tenant-requests", "mine", params] as const,
  myOccupants: ["tenant-requests", "my-occupants"] as const,
  manager: (params: TenantRequestsQueryParams) => ["tenant-requests", "manager", params] as const,
  detail: (requestId: string) => ["tenant-requests", "detail", requestId] as const,
}

export function useMySelectableOccupants(enabled = true) {
  return useQuery({
    queryKey: tenantRequestKeys.myOccupants,
    queryFn: getMySelectableOccupants,
    enabled,
  })
}

export function useMyTenantRequests(params: TenantRequestsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: tenantRequestKeys.mine(params),
    queryFn: () => getMyTenantRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useTenantRequests(params: TenantRequestsQueryParams = {}, enabled = true) {
  return useQuery({
    queryKey: tenantRequestKeys.manager(params),
    queryFn: () => getTenantRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useTenantRequest(requestId: string | null, enabled = true) {
  return useQuery({
    queryKey: tenantRequestKeys.detail(requestId ?? ""),
    queryFn: () => getTenantRequest(requestId!),
    enabled: enabled && Boolean(requestId),
  })
}

export function useCreateTenantRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createTenantRequest,
    onSuccess: async (request) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: tenantRequestKeys.mine({}) }),
        queryClient.invalidateQueries({ queryKey: ["tenant-requests", "mine"] }),
      ])
      queryClient.setQueryData(tenantRequestKeys.detail(request.id), request)
    },
  })
}

function useInvalidateDecision() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: tenantRequestKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["occupants"] }),
      queryClient.invalidateQueries({ queryKey: ["rooms"] }),
      queryClient.invalidateQueries({ queryKey: ["contracts"] }),
    ])
}

export function useApproveTenantRequest() {
  const invalidate = useInvalidateDecision()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, responseNote }: { requestId: string; responseNote?: string }) =>
      approveTenantRequest(requestId, responseNote),
    onSuccess: async (request) => {
      queryClient.setQueryData(tenantRequestKeys.detail(request.id), request)
      await invalidate()
    },
    onError: (error) => {
      if (errorStatus(error) === 409) void queryClient.invalidateQueries({ queryKey: tenantRequestKeys.all })
    },
  })
}

/** Yêu cầu sửa chữa chỉ đổi trạng thái, không đụng người ở hay hợp đồng nên chỉ làm mới danh sách yêu cầu. */
export function useUpdateMaintenanceStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, status, responseNote }: { requestId: string; status: MaintenanceTargetStatus; responseNote?: string }) =>
      updateMaintenanceStatus(requestId, status, responseNote),
    onSuccess: async (request) => {
      queryClient.setQueryData(tenantRequestKeys.detail(request.id), request)
      await queryClient.invalidateQueries({ queryKey: tenantRequestKeys.all })
    },
    onError: (error) => {
      if (errorStatus(error) === 409) void queryClient.invalidateQueries({ queryKey: tenantRequestKeys.all })
    },
  })
}

export function useRejectTenantRequest() {
  const invalidate = useInvalidateDecision()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ requestId, responseNote }: { requestId: string; responseNote: string }) =>
      rejectTenantRequest(requestId, responseNote),
    onSuccess: async (request) => {
      queryClient.setQueryData(tenantRequestKeys.detail(request.id), request)
      await invalidate()
    },
    onError: (error) => {
      if (errorStatus(error) === 409) void queryClient.invalidateQueries({ queryKey: tenantRequestKeys.all })
    },
  })
}
