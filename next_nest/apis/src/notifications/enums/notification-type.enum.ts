export enum NotificationType {
  INVOICE_ISSUED = 'INVOICE_ISSUED',
  INVOICE_DUE_SOON = 'INVOICE_DUE_SOON',
  INVOICE_OVERDUE = 'INVOICE_OVERDUE',
  REQUEST_PROCESSED = 'REQUEST_PROCESSED',
  // Phiếu, yêu cầu mới cần duyệt: gửi người có quyền duyệt
  APPROVAL_REQUESTED = 'APPROVAL_REQUESTED',
  // Kết quả duyệt, từ chối: gửi người gửi phiếu
  APPROVAL_DECIDED = 'APPROVAL_DECIDED',
}
