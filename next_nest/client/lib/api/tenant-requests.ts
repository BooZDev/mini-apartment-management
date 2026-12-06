import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateOccupantChangePayload,
  TenantRequest,
  TenantRequestsQueryParams,
} from "@/lib/types/tenant-requests"

export async function createTenantRequest(payload: CreateOccupantChangePayload): Promise<TenantRequest> {
  const res = await api.post<ApiData<TenantRequest>>("/me/requests", payload)
  return res.data.data
}

export async function getMyTenantRequests(params: TenantRequestsQueryParams = {}): Promise<Paginated<TenantRequest>> {
  const res = await api.get<Paginated<TenantRequest>>("/me/requests", {
    params: { page: params.page, pageSize: params.pageSize },
  })
  return res.data
}

export async function getTenantRequests(params: TenantRequestsQueryParams = {}): Promise<Paginated<TenantRequest>> {
  const res = await api.get<Paginated<TenantRequest>>("/requests", {
    params: {
      page: params.page,
      pageSize: params.pageSize,
      type: params.type,
      status: params.status,
      roomId: params.roomId,
    },
  })
  return res.data
}

export async function getTenantRequest(requestId: string): Promise<TenantRequest> {
  const res = await api.get<ApiData<TenantRequest>>(`/requests/${requestId}`)
  return res.data.data
}

export async function approveTenantRequest(requestId: string, responseNote?: string): Promise<TenantRequest> {
  const res = await api.post<ApiData<TenantRequest>>(`/requests/${requestId}/approve`, {
    responseNote: responseNote?.trim() || undefined,
  })
  return res.data.data
}

export async function rejectTenantRequest(requestId: string, responseNote: string): Promise<TenantRequest> {
  const res = await api.post<ApiData<TenantRequest>>(`/requests/${requestId}/reject`, {
    responseNote: responseNote.trim(),
  })
  return res.data.data
}
