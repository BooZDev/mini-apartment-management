import { ApprovalColumns, toApprovalInfo } from 'src/common/approval/approval-request';

export type AdjustmentRow = ApprovalColumns & {
  id: string;
  invoice_id: string;
  invoice_code: string;
  amount: number;
  reason: string;
  status: string;
  total?: number;
};

export const ADJUSTMENT_SELECT = `
  select a.id, a.invoice_id, i.code as invoice_code, a.amount, a.reason, a.status,
         a.requested_by, ru.full_name as requested_by_name, a.requested_at,
         a.decided_by, du.full_name as decided_by_name, a.decided_at, a.decision_note
    from public.invoice_adjustments a
    join public.invoices i on i.id = a.invoice_id
    join public.users ru on ru.id = a.requested_by
    left join public.users du on du.id = a.decided_by`;

export function toAdjustment(r: AdjustmentRow) {
  return {
    id: r.id,
    invoiceId: r.invoice_id,
    invoiceCode: r.invoice_code,
    amount: r.amount,
    reason: r.reason,
    status: r.status,
    ...toApprovalInfo(r),
  };
}
