import { EntityManager } from 'typeorm';
import { AppException } from 'src/common/exceptions/app.exception';
import { toVnDateTime } from 'src/common/utils/date.util';

// Luật chung của phiếu điều chỉnh, phiếu thay công tơ, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn.
// Thứ tự khóa dữ liệu khác nhau theo loại phiếu nên để ở từng service

export type DecisionStatus = 'APPROVED' | 'REJECTED';

type ApprovalTable =
  | 'invoice_adjustments'
  | 'meter_replacements'
  | 'payment_cancellation_requests'
  | 'refund_cancellation_requests';

type ApprovalRequest = { status: string; requestedBy: { id: string } };

/** Các cột người gửi, người duyệt có ở mọi bảng phiếu. */
export type ApprovalColumns = {
  requested_by: string;
  requested_by_name: string;
  requested_at: Date;
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: Date | null;
  decision_note: string | null;
};

export function toApprovalInfo(r: ApprovalColumns) {
  return {
    requestedBy: { id: r.requested_by, fullName: r.requested_by_name },
    requestedAt: toVnDateTime(r.requested_at),
    decidedBy: r.decided_by ? { id: r.decided_by, fullName: r.decided_by_name } : null,
    decidedAt: toVnDateTime(r.decided_at),
    decisionNote: r.decision_note,
  };
}

/** Phiếu chỉ xử lý một lần; người duyệt phải khác người gửi. */
export function assertDecidable(request: ApprovalRequest, status: DecisionStatus, userId: string) {
  assertPending(request);
  if (status === 'APPROVED' && request.requestedBy.id === userId) throw new AppException('SELF_APPROVAL_NOT_ALLOWED');
}

/** Chỉ người gửi rút lại được phiếu còn chờ duyệt. */
export function assertWithdrawable(request: ApprovalRequest, userId: string) {
  assertPending(request);
  if (request.requestedBy.id !== userId) throw new AppException('NOT_REQUESTER');
}

function assertPending(request: ApprovalRequest) {
  if (request.status !== 'PENDING') throw new AppException('REQUEST_ALREADY_PROCESSED');
}

export async function saveDecision(
  manager: EntityManager,
  table: ApprovalTable,
  id: string,
  status: DecisionStatus,
  userId: string,
  note: string | null,
) {
  await manager.query(
    `update public.${table}
        set status = $2, decided_by = $3, decided_at = now(), decision_note = $4
      where id = $1`,
    [id, status, userId, note],
  );
}

export async function saveWithdrawal(manager: EntityManager, table: ApprovalTable, id: string, userId: string) {
  await manager.query(
    `update public.${table} set status = 'WITHDRAWN', decided_by = $2, decided_at = now() where id = $1`,
    [id, userId],
  );
}
