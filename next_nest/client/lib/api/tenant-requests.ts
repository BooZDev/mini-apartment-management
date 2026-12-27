import { api, type ApiData, type Paginated } from "@/lib/api"
import type {
  CreateTenantRequestPayload,
  MaintenanceTargetStatus,
  TenantRequest,
  TenantRequestsQueryParams,
} from "@/lib/types/tenant-requests"

export type TenantSelectableOccupant = {
  id: string
  fullName: string
  isPrimary: boolean
}

export async function getMySelectableOccupants(): Promise<TenantSelectableOccupant[]> {
  const res = await api.get<ApiData<TenantSelectableOccupant[]>>("/me/occupants")
  return res.data.data
}

export async function createTenantRequest(payload: CreateTenantRequestPayload): Promise<TenantRequest> {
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

export async function updateMaintenanceStatus(
  requestId: string,
  status: MaintenanceTargetStatus,
  responseNote?: string,
): Promise<TenantRequest> {
  const res = await api.patch<ApiData<TenantRequest>>(`/requests/${requestId}/status`, {
    status,
    responseNote: responseNote?.trim() || undefined,
  })
  return res.data.data
}
