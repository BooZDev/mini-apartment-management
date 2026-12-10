export type AuditActor = {
  /** `null` với tác vụ định kỳ của hệ thống (username `he-thong`). */
  id: string | null
  username: string
  fullName: string
}

/** AUD-01: một mục nhật ký, chỉ đọc. */
export type AuditLog = {
  id: string
  occurredAt: string
  actor: AuditActor
  action: string
  entityType: string
  entityId: string | null
  summary: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  requestId: string | null
}

export type AuditLogQuery = {
  fromDate?: string
  toDate?: string
  actorId?: string
  action?: string
  entityType?: string
  entityId?: string
  page?: number
  pageSize?: number
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  INVOICES_ISSUED: "Phát hành hóa đơn",
  RENT_CYCLE_INVOICE_ISSUED: "Tự động phát hành hóa đơn tiền phòng",
  SETTLEMENT_ISSUED: "Phát hành hóa đơn tất toán",
  DEPOSIT_APPLIED: "Cấn trừ tiền cọc",
  PAYMENT_CREATED: "Ghi nhận thanh toán",
  PAYMENT_CANCELLATION_REQUESTED: "Yêu cầu hủy thanh toán",
  PAYMENT_CANCELLED: "Duyệt hủy thanh toán",
  PAYMENT_CANCELLATION_REJECTED: "Từ chối hủy thanh toán",
  PAYMENT_CANCELLATION_WITHDRAWN: "Rút lại yêu cầu hủy thanh toán",
  ADJUSTMENT_CREATED: "Tạo phiếu điều chỉnh",
  ADJUSTMENT_APPROVED: "Duyệt phiếu điều chỉnh",
  ADJUSTMENT_REJECTED: "Từ chối phiếu điều chỉnh",
  ADJUSTMENT_WITHDRAWN: "Rút lại phiếu điều chỉnh",
  REFUND_CREATED: "Hoàn tiền cho người thuê",
  REFUND_CANCELLATION_REQUESTED: "Yêu cầu hủy phiếu hoàn tiền",
  REFUND_CANCELLED: "Duyệt hủy phiếu hoàn tiền",
  REFUND_CANCELLATION_REJECTED: "Từ chối hủy phiếu hoàn tiền",
  REFUND_CANCELLATION_WITHDRAWN: "Rút lại yêu cầu hủy phiếu hoàn tiền",
  EXTRA_CHARGE_CREATED: "Thêm khoản phát sinh",
  EXTRA_CHARGE_DELETED: "Xóa khoản phát sinh",
  BILLING_PERIOD_DELETED: "Xóa kỳ thu",
  ROOM_CREATED: "Thêm phòng",
  ROOM_UPDATED: "Sửa phòng",
  CHARGE_TYPE_CREATED: "Thêm loại phí",
  CHARGE_TYPE_UPDATED: "Sửa loại phí",
  PRICE_CREATED: "Thêm bảng giá",
  PRICE_DELETED: "Xóa bảng giá",
  EXPENSE_CREATED: "Ghi khoản chi",
  PERSONAL_DATA_VIEWED: "Xem dữ liệu cá nhân",
  PERSONAL_DATA_EXPORTED: "Xuất dữ liệu cá nhân",
  PERSONAL_DATA_ANONYMIZED: "Ẩn dữ liệu cá nhân",
  CONTRACT_CREATED: "Tạo hợp đồng",
  CONTRACT_UPDATED: "Sửa hợp đồng",
  CONTRACT_RENEWED: "Gia hạn hợp đồng",
  CONTRACT_ENDED: "Kết thúc hợp đồng",
  OCCUPANT_CREATED: "Thêm người ở",
  OCCUPANT_UPDATED: "Sửa thông tin người ở",
  OCCUPANT_MOVED_OUT: "Người ở chuyển đi",
  METER_REPLACEMENT_CREATED: "Tạo yêu cầu thay công tơ",
  METER_REPLACEMENT_APPROVED: "Duyệt thay công tơ",
  METER_REPLACEMENT_REJECTED: "Từ chối thay công tơ",
  METER_REPLACEMENT_WITHDRAWN: "Rút lại phiếu thay công tơ",
  USER_CREATED: "Tạo tài khoản",
  USER_ROLES_CHANGED: "Đổi vai trò tài khoản",
  USER_LOCKED: "Khóa tài khoản",
  USER_UNLOCKED: "Mở khóa tài khoản",
  PASSWORD_RESET: "Đặt lại mật khẩu",
}

/** Nhóm hành động cho ô lọc: thao tác về tiền, dữ liệu cá nhân (BR-36) rồi các nhóm còn lại. */
export const AUDIT_ACTION_GROUPS: { label: string; actions: string[] }[] = [
  {
    label: "Thao tác về tiền",
    actions: [
      "INVOICES_ISSUED",
      "RENT_CYCLE_INVOICE_ISSUED",
      "SETTLEMENT_ISSUED",
      "DEPOSIT_APPLIED",
      "PAYMENT_CREATED",
      "PAYMENT_CANCELLATION_REQUESTED",
      "PAYMENT_CANCELLED",
      "PAYMENT_CANCELLATION_REJECTED",
      "PAYMENT_CANCELLATION_WITHDRAWN",
      "ADJUSTMENT_CREATED",
      "ADJUSTMENT_APPROVED",
      "ADJUSTMENT_REJECTED",
      "ADJUSTMENT_WITHDRAWN",
      "REFUND_CREATED",
      "REFUND_CANCELLATION_REQUESTED",
      "REFUND_CANCELLED",
      "REFUND_CANCELLATION_REJECTED",
      "REFUND_CANCELLATION_WITHDRAWN",
      "EXTRA_CHARGE_CREATED",
      "EXTRA_CHARGE_DELETED",
      "BILLING_PERIOD_DELETED",
      "CHARGE_TYPE_CREATED",
      "CHARGE_TYPE_UPDATED",
      "PRICE_CREATED",
      "PRICE_DELETED",
      "EXPENSE_CREATED",
    ],
  },
  { label: "Dữ liệu cá nhân", actions: ["PERSONAL_DATA_VIEWED", "PERSONAL_DATA_EXPORTED", "PERSONAL_DATA_ANONYMIZED"] },
  {
    label: "Phòng, hợp đồng, người ở, công tơ",
    actions: [
      "ROOM_CREATED",
      "ROOM_UPDATED",
      "CONTRACT_CREATED",
      "CONTRACT_UPDATED",
      "CONTRACT_RENEWED",
      "CONTRACT_ENDED",
      "OCCUPANT_CREATED",
      "OCCUPANT_UPDATED",
      "OCCUPANT_MOVED_OUT",
      "METER_REPLACEMENT_CREATED",
      "METER_REPLACEMENT_APPROVED",
      "METER_REPLACEMENT_REJECTED",
      "METER_REPLACEMENT_WITHDRAWN",
    ],
  },
  { label: "Tài khoản", actions: ["USER_CREATED", "USER_ROLES_CHANGED", "USER_LOCKED", "USER_UNLOCKED", "PASSWORD_RESET"] },
]

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  INVOICE: "Hóa đơn",
  PAYMENT: "Thanh toán",
  INVOICE_ADJUSTMENT: "Phiếu điều chỉnh",
  INVOICE_REFUND: "Hoàn tiền",
  EXTRA_CHARGE: "Khoản phát sinh",
  BILLING_PERIOD: "Kỳ thu",
  ROOM: "Phòng",
  CHARGE_TYPE: "Loại phí",
  CHARGE_PRICE: "Bảng giá",
  EXPENSE: "Khoản chi",
  CONTRACT: "Hợp đồng",
  OCCUPANT: "Người ở",
  METER_REPLACEMENT: "Thay công tơ",
  USER: "Tài khoản",
}

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action
}

export function auditEntityLabel(entityType: string): string {
  return AUDIT_ENTITY_LABELS[entityType] ?? entityType
}

/** Tên trường trong giá trị trước, sau của mục nhật ký (theo các lần ghi nhật ký ở API). */
export const AUDIT_FIELD_LABELS: Record<string, string> = {
  addendumNumber: "Số phụ lục",
  amount: "Số tiền",
  applied: "Số đã cấn trừ",
  areaM2: "Diện tích (m²)",
  billingDate: "Ngày thu",
  calculationMethod: "Cách tính",
  cancelledBeforeStart: "Hủy trước ngày bắt đầu",
  category: "Loại chi",
  changedFields: "Trường đã sửa",
  code: "Mã",
  contractNumber: "Số hợp đồng",
  count: "Số bản ghi",
  coverageFrom: "Tính từ ngày",
  coverageTo: "Tính đến ngày",
  dateOfBirth: "Ngày sinh",
  dueDate: "Hạn thanh toán",
  deposit: "Tiền cọc",
  depositApplied: "Cọc đã cấn trừ",
  depositRefund: "Cọc hoàn lại",
  description: "Mô tả",
  effectiveFrom: "Áp dụng từ",
  email: "Email",
  endDate: "Ngày kết thúc",
  endNote: "Ghi chú kết thúc",
  endedOn: "Ngày kết thúc thực tế",
  floor: "Tầng",
  fullName: "Họ và tên",
  gender: "Giới tính",
  hometown: "Quê quán",
  includeMovedOut: "Gồm người đã rời đi",
  invoiceCode: "Hóa đơn",
  invoices: "Hóa đơn",
  isMandatory: "Bắt buộc",
  isUnderMaintenance: "Bảo trì",
  lastMoveOutDate: "Ngày rời đi gần nhất",
  lineCount: "Số dòng",
  listedPrice: "Giá niêm yết",
  meterType: "Loại công tơ",
  method: "Hình thức",
  monthlyRent: "Giá thuê tháng",
  moveInDate: "Ngày chuyển đến",
  moveOutDate: "Ngày rời đi",
  name: "Tên",
  newStartReading: "Chỉ số đầu công tơ mới",
  note: "Ghi chú",
  occupantCount: "Số người ở",
  oldFinalReading: "Chỉ số cuối công tơ cũ",
  paidOn: "Ngày nộp",
  parts: "Các phần",
  period: "Kỳ",
  phone: "Điện thoại",
  readingCleared: "Đã xóa chỉ số",
  reason: "Lý do",
  receiptNumber: "Số biên lai",
  refundNumber: "Số phiếu hoàn",
  refundedOn: "Ngày hoàn",
  relationshipToPrimary: "Quan hệ",
  rentCycleMonths: "Chu kỳ thu tiền phòng (tháng)",
  replacedOn: "Ngày thay",
  requests: "Số yêu cầu",
  residenceRegistrationStatus: "Tạm trú",
  roles: "Vai trò",
  roomCode: "Phòng",
  settlementTotal: "Tổng thanh lý",
  spentOn: "Ngày chi",
  startDate: "Ngày bắt đầu",
  status: "Trạng thái",
  targetInvoiceCode: "Hóa đơn được cấn trừ",
  tenantAccount: "Có tài khoản người thuê",
  tenantUsername: "Tài khoản người thuê",
  totalAmount: "Tổng tiền",
  unit: "Đơn vị",
  unitPrice: "Đơn giá",
  username: "Tên đăng nhập",
}
