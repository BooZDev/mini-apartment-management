"use client"

export type TenantRequestType = "OCCUPANT_CHANGE" | "MAINTENANCE"
export type TenantRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "NEW" | "IN_PROGRESS" | "DONE"
export type OccupantChangeAction = "ADD" | "MOVE_OUT" | "UPDATE"
/** Trạng thái Quản lý được chuyển yêu cầu sửa chữa sang (PATCH /requests/{id}/status). */
export type MaintenanceTargetStatus = "IN_PROGRESS" | "DONE" | "REJECTED"

export const TENANT_REQUEST_TYPE_LABELS: Record<TenantRequestType, string> = {
  OCCUPANT_CHANGE: "Thay đổi người ở",
  MAINTENANCE: "Sửa chữa, phản ánh",
}

const STATUS_LABELS: Record<TenantRequestStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Đã từ chối",
  NEW: "Mới",
  IN_PROGRESS: "Đang xử lý",
  DONE: "Hoàn thành",
}

/** Nhãn trạng thái theo loại: yêu cầu sửa chữa dùng "Từ chối" (Q-55), thay đổi người ở dùng "Đã từ chối". */
export function requestStatusLabel(type: TenantRequestType | null, status: TenantRequestStatus): string {
  if (status === "REJECTED" && type !== "OCCUPANT_CHANGE") return "Từ chối"
  return STATUS_LABELS[status] ?? status
}

/** Trạng thái mỗi loại yêu cầu có thể có, theo thứ tự vòng đời. */
export const REQUEST_STATUSES_BY_TYPE: Record<TenantRequestType, TenantRequestStatus[]> = {
  OCCUPANT_CHANGE: ["PENDING", "APPROVED", "REJECTED"],
  MAINTENANCE: ["NEW", "IN_PROGRESS", "DONE", "REJECTED"],
}

/** Bước chuyển hợp lệ của yêu cầu sửa chữa: Mới sang Đang xử lý hoặc Từ chối; Đang xử lý sang Hoàn thành hoặc Từ chối. */
export const MAINTENANCE_TRANSITIONS: Partial<Record<TenantRequestStatus, MaintenanceTargetStatus[]>> = {
  NEW: ["IN_PROGRESS", "REJECTED"],
  IN_PROGRESS: ["DONE", "REJECTED"],
}

/** Nhãn loại thay đổi người ở, dùng ở danh sách, lịch sử và chi tiết yêu cầu. */
export const OCCUPANT_CHANGE_ACTION_LABELS: Record<OccupantChangeAction, string> = {
  ADD: "Thêm người ở",
  MOVE_OUT: "Người rời đi",
  UPDATE: "Cập nhật người ở",
}

export type RequestPerson = { id: string; fullName: string }

export type OccupantChangeProposal = {
  action: OccupantChangeAction
  occupantId: string | null
  proposedData: Record<string, unknown> | null
  moveOutDate: string | null
}

export type TenantRequest = {
  id: string
  type: TenantRequestType
  roomId: string
  roomCode: string
  contractId: string
  title: string
  description: string | null
  occupantChange: OccupantChangeProposal | null
  status: TenantRequestStatus
  submittedBy: RequestPerson
  submittedAt: string
  handledBy: RequestPerson | null
  handledAt: string | null
  responseNote: string | null
}

export type TenantRequestsQueryParams = {
  page?: number
  pageSize?: number
  type?: TenantRequestType
  status?: TenantRequestStatus
  roomId?: string
}

export type CreateOccupantChangePayload = {
  type: "OCCUPANT_CHANGE"
  title: string
  description?: string
  occupantChange:
    | { action: "ADD"; proposedData: Record<string, unknown> }
    | { action: "MOVE_OUT"; occupantId: string; moveOutDate: string }
    | { action: "UPDATE"; occupantId: string; proposedData: Record<string, unknown> }
}

export type CreateMaintenancePayload = {
  type: "MAINTENANCE"
  title: string
  description?: string
}

export type CreateTenantRequestPayload = CreateOccupantChangePayload | CreateMaintenancePayload
