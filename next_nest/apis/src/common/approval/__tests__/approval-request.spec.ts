import type { EntityManager } from 'typeorm';
import { assertDecidable, assertWithdrawable, saveDecision, saveWithdrawal, toApprovalInfo } from '../approval-request';

const request = (status: string) => ({ status, requestedBy: { id: 'requester' } });
const code = (value: string) => expect.objectContaining({ code: value }) as Error;

describe('Luật chung của phiếu chờ duyệt', () => {
  it.each(['APPROVED', 'REJECTED', 'WITHDRAWN'])('phiếu đã %s thì không duyệt, từ chối hay rút lại được nữa', (status) => {
    expect(() => assertDecidable(request(status), 'APPROVED', 'approver')).toThrow(code('REQUEST_ALREADY_PROCESSED'));
    expect(() => assertDecidable(request(status), 'REJECTED', 'approver')).toThrow(code('REQUEST_ALREADY_PROCESSED'));
    expect(() => assertWithdrawable(request(status), 'requester')).toThrow(code('REQUEST_ALREADY_PROCESSED'));
  });

  it('người gửi không tự duyệt được nhưng từ chối được; người khác duyệt được', () => {
    expect(() => assertDecidable(request('PENDING'), 'APPROVED', 'requester')).toThrow(code('SELF_APPROVAL_NOT_ALLOWED'));
    expect(() => assertDecidable(request('PENDING'), 'REJECTED', 'requester')).not.toThrow();
    expect(() => assertDecidable(request('PENDING'), 'APPROVED', 'approver')).not.toThrow();
  });

  it('chỉ người gửi rút lại được phiếu', () => {
    expect(() => assertWithdrawable(request('PENDING'), 'approver')).toThrow(code('NOT_REQUESTER'));
    expect(() => assertWithdrawable(request('PENDING'), 'requester')).not.toThrow();
  });

  it('lưu quyết định kèm người duyệt, ghi chú; rút lại không có ghi chú', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    const manager = { query } as unknown as EntityManager;

    await saveDecision(manager, 'invoice_adjustments', 'request-1', 'REJECTED', 'approver', 'Sai số tiền');
    expect(query).toHaveBeenLastCalledWith(expect.stringMatching(/update public\.invoice_adjustments\s+set status = \$2/), [
      'request-1',
      'REJECTED',
      'approver',
      'Sai số tiền',
    ]);

    await saveWithdrawal(manager, 'meter_replacements', 'request-2', 'requester');
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining(`update public.meter_replacements set status = 'WITHDRAWN'`),
      ['request-2', 'requester'],
    );
  });

  it('hiển thị người gửi, người duyệt; chưa duyệt thì để trống', () => {
    const row = {
      requested_by: 'requester',
      requested_by_name: 'Kế toán',
      requested_at: new Date('2026-12-09T03:00:00Z'),
      decided_by: null,
      decided_by_name: null,
      decided_at: null,
      decision_note: null,
    };
    expect(toApprovalInfo(row)).toEqual({
      requestedBy: { id: 'requester', fullName: 'Kế toán' },
      requestedAt: '2026-12-09T10:00:00.000+07:00',
      decidedBy: null,
      decidedAt: null,
      decisionNote: null,
    });
    expect(
      toApprovalInfo({
        ...row,
        decided_by: 'approver',
        decided_by_name: 'Quản lý',
        decided_at: new Date('2026-12-09T04:00:00Z'),
        decision_note: 'Đã kiểm tra',
      }),
    ).toMatchObject({
      decidedBy: { id: 'approver', fullName: 'Quản lý' },
      decidedAt: '2026-12-09T11:00:00.000+07:00',
      decisionNote: 'Đã kiểm tra',
    });
  });
});
