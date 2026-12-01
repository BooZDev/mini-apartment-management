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
  recorded_by: string;
  recorded_by_name: string;
  recorded_at: Date;
  total?: number;
};

export const REFUND_SELECT = `
  select f.id, f.refund_number, f.invoice_id, i.code as invoice_code, i.contract_id, r.code as room_code,
         f.amount, f.method, f.target_invoice_id, ti.code as target_invoice_code, f.credit_payment_id,
         f.recipient_name, f.reference_code, f.refunded_on, f.note,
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
    ...(!options.hideRecordedBy && { recordedBy: { id: r.recorded_by, fullName: r.recorded_by_name } }),
    recordedAt: toVnDateTime(r.recorded_at),
  };
}
