-- =====================================================================
-- Thông báo trong ứng dụng cho phiếu cần duyệt: phiếu điều chỉnh, yêu cầu hủy thanh toán,
-- yêu cầu hủy phiếu hoàn, phiếu thay công tơ.
-- APPROVAL_REQUESTED gửi người có quyền duyệt (trừ người gửi); APPROVAL_DECIDED gửi người gửi khi có kết quả.
-- Email vẫn chỉ gửi cho người thuê (notification_email_captures lọc vai trò TENANT).
-- =====================================================================
alter table public.notifications
  drop constraint notifications_type,
  drop constraint notifications_related,
  add constraint notifications_type check (type in (
    'INVOICE_ISSUED', 'INVOICE_DUE_SOON', 'INVOICE_OVERDUE', 'REQUEST_PROCESSED',
    'APPROVAL_REQUESTED', 'APPROVAL_DECIDED')),
  add constraint notifications_related check ((related_type is null) = (related_id is null)
    and (related_type is null or related_type in (
      'INVOICE', 'REQUEST', 'ADJUSTMENT', 'PAYMENT_CANCELLATION', 'REFUND_CANCELLATION', 'METER_REPLACEMENT')));
