"use client"

export type TenantRequestType = "OCCUPANT_CHANGE" | "MAINTENANCE"
export type TenantRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "NEW" | "IN_PROGRESS" | "DONE"
export type OccupantChangeAction = "ADD" | "MOVE_OUT" | "UPDATE"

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
