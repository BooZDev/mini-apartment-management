import { toVnDateTime } from 'src/common/utils/date.util';

export type RefundRow = {
  id: string;
  refund_number: string;
  invoice_id: string;
  invoice_code: string;
  contract_id: string;
  room_code: string;
  amount: number;
  method: string;
  target_invoice_id: string | null;
  target_invoice_code: string | null;
  credit_payment_id: string | null;
  recipient_name: string | null;
  reference_code: string | null;
  refunded_on: string;
  note: string | null;
  status: string;
  cancelled_at: Date | null;
  cancel_reason: string | null;
  recorded_by: string;
  recorded_by_name: string;
  recorded_at: Date;
  total?: number;
};

export const REFUND_SELECT = `
  select f.id, f.refund_number, f.invoice_id, i.code as invoice_code, i.contract_id, r.code as room_code,
         f.amount, f.method, f.target_invoice_id, ti.code as target_invoice_code, f.credit_payment_id,
         f.recipient_name, f.reference_code, f.refunded_on, f.note, f.status, f.cancelled_at, f.cancel_reason,
         f.recorded_by, u.full_name as recorded_by_name, f.recorded_at
    from public.invoice_refunds f
    join public.invoices i on i.id = f.invoice_id
    join public.rooms r on r.id = i.room_id
    join public.users u on u.id = f.recorded_by
    left join public.invoices ti on ti.id = f.target_invoice_id`;

/** Refund (REF-02, REF-03); người thuê (TEN-03) không thấy người lập phiếu. */
export function toRefund(r: RefundRow, options: { hideRecordedBy?: boolean } = {}) {
  return {
    id: r.id,
    refundNumber: r.refund_number,
    invoiceId: r.invoice_id,
    invoiceCode: r.invoice_code,
    roomCode: r.room_code,
    amount: r.amount,
    method: r.method,
    targetInvoice: r.target_invoice_id ? { id: r.target_invoice_id, code: r.target_invoice_code } : null,
    creditPaymentId: r.credit_payment_id,
    recipientName: r.recipient_name,
    referenceCode: r.reference_code,
    refundedOn: r.refunded_on,
    note: r.note,
    status: r.status,
    cancelledAt: toVnDateTime(r.cancelled_at),
    cancelReason: r.cancel_reason,
    ...(!options.hideRecordedBy && { recordedBy: { id: r.recorded_by, fullName: r.recorded_by_name } }),
    recordedAt: toVnDateTime(r.recorded_at),
  };
}

export type RefundCancellationRow = {
  id: string;
  refund_id: string;
  refund_number: string;
  invoice_code: string;
  amount: number;
  method: string;
  reason: string;
  status: string;
  requested_by: string;
  requested_by_name: string;
  requested_at: Date;
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: Date | null;
  decision_note: string | null;
  total?: number;
};

export const REFUND_CANCELLATION_SELECT = `
  select c.id, c.refund_id, f.refund_number, i.code as invoice_code, f.amount, f.method, c.reason, c.status,
         c.requested_by, ru.full_name as requested_by_name, c.requested_at,
         c.decided_by, du.full_name as decided_by_name, c.decided_at, c.decision_note
    from public.refund_cancellation_requests c
    join public.invoice_refunds f on f.id = c.refund_id
    join public.invoices i on i.id = f.invoice_id
    join public.users ru on ru.id = c.requested_by
    left join public.users du on du.id = c.decided_by`;

/** Yêu cầu hủy phiếu hoàn tiền. */
export function toRefundCancellation(r: RefundCancellationRow) {
  return {
    id: r.id,
    refundId: r.refund_id,
    refundNumber: r.refund_number,
    invoiceCode: r.invoice_code,
    amount: r.amount,
    method: r.method,
    reason: r.reason,
    status: r.status,
    requestedBy: { id: r.requested_by, fullName: r.requested_by_name },
    requestedAt: toVnDateTime(r.requested_at),
    decidedBy: r.decided_by ? { id: r.decided_by, fullName: r.decided_by_name } : null,
    decidedAt: toVnDateTime(r.decided_at),
    decisionNote: r.decision_note,
  };
}
