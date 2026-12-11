import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import type { IdempotencyService } from 'src/idempotency/idempotency.service';
import type { NotificationsService } from 'src/notifications/notifications.service';
import type { RefundRow } from 'src/refunds/refund-view';
import { RefundsService } from 'src/refunds/refunds.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

function makeCtx(id: string, username: string, roles: Role[]): RequestContext {
  return {
    user: {
      id,
      username,
      fullName: username,
      roles,
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: null,
      sessionId: 'sess-1',
    },
    requestId: 'req-refund-cancel',
  };
}

const KT_CTX = makeCtx('acct-1', 'ketoan01', [Role.ACCOUNTANT]);
const QL_CTX = makeCtx('mgr-1', 'quanly01', [Role.MANAGER]);
const DUAL_CTX = makeCtx('dual-1', 'qlketoan01', [Role.MANAGER, Role.ACCOUNTANT]);

const CASH_REFUND: RefundRow = {
  id: 'ref-1',
  refund_number: 'PH-202612-0001',
  invoice_id: 'inv-a',
  invoice_code: 'HD-202611-P101',
  contract_id: 'contract-1',
  room_code: 'P101',
  amount: 200000,
  method: 'CASH',
  target_invoice_id: null,
  target_invoice_code: null,
  credit_payment_id: null,
  recipient_name: 'Nguyễn Văn A',
  reference_code: null,
  refunded_on: '2026-12-10',
  note: null,
  status: 'VALID',
  cancelled_at: null,
  cancel_reason: null,
  recorded_by: 'acct-1',
  recorded_by_name: 'Kế toán',
  recorded_at: new Date('2026-12-10T03:00:00Z'),
};

const OFFSET_REFUND: RefundRow = {
  ...CASH_REFUND,
  id: 'ref-2',
  refund_number: 'PH-202612-0002',
  method: 'OFFSET',
  target_invoice_id: 'inv-b',
  target_invoice_code: 'HD-202612-P101',
  credit_payment_id: 'pay-credit',
  recipient_name: null,
};

const PENDING_REQUEST = {
  id: 'rcr-1',
  refund_id: 'ref-1',
  refund_number: 'PH-202612-0001',
  invoice_code: 'HD-202611-P101',
  amount: 200000,
  method: 'CASH',
  reason: 'Lập nhầm phiếu, khách chưa nhận tiền',
  status: 'PENDING',
  requested_by: 'acct-1',
  requested_by_name: 'Kế toán',
  requested_at: new Date('2026-12-10T04:00:00Z'),
  decided_by: null,
  decided_by_name: null,
  decided_at: null,
  decision_note: null,
};

const decided = (status: string, by: string, note: string | null = null) => ({
  ...PENDING_REQUEST,
  status,
  decided_by: by,
  decided_by_name: by,
  decided_at: new Date('2026-12-10T05:00:00Z'),
  decision_note: note,
});

describe('Hủy phiếu hoàn tiền: Kế toán gửi yêu cầu, Quản lý hoặc Chủ nhà duyệt', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const notificationsService = { create: jest.fn().mockResolvedValue(undefined), createForRoles: jest.fn().mockResolvedValue(undefined) };
    const service = new RefundsService(
      dataSource,
      auditLogsService as unknown as AuditLogsService,
      {} as IdempotencyService,
      notificationsService as unknown as NotificationsService,
    );
    return { service, query, auditLogsService, notificationsService };
  }

  describe('Gửi yêu cầu hủy', () => {
    it('phiếu hợp lệ -> yêu cầu PENDING, phiếu chờ hủy (vẫn được tính), ghi REFUND_CANCELLATION_REQUESTED', async () => {
      const { service, query, auditLogsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'ref-1' }]) // lockRow phiếu hoàn
        .mockResolvedValueOnce([CASH_REFUND]) // phiếu hoàn
        .mockResolvedValueOnce([{ id: 'rcr-1' }]) // insert yêu cầu
        .mockResolvedValueOnce(undefined) // update phiếu chờ hủy
        .mockResolvedValueOnce([PENDING_REQUEST]); // yêu cầu vừa tạo

      const res = await service.requestCancellation('ref-1', { reason: 'Lập nhầm phiếu, khách chưa nhận tiền' }, KT_CTX);

      expect(res).toMatchObject({ id: 'rcr-1', status: 'PENDING', refundNumber: 'PH-202612-0001' });
      expect(query).toHaveBeenCalledWith(
        `update public.invoice_refunds set status = 'PENDING_CANCELLATION' where id = $1`,
        ['ref-1'],
      );
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        KT_CTX,
        expect.objectContaining({ action: 'REFUND_CANCELLATION_REQUESTED', entityId: 'ref-1' }),
      );
    });

    it.each([
      ['CANCELLED', 'REFUND_ALREADY_CANCELLED'],
      ['PENDING_CANCELLATION', 'REFUND_CANCELLATION_ALREADY_PENDING'],
    ])('phiếu ở trạng thái %s -> %s', async (status, expected) => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'ref-1' }]).mockResolvedValueOnce([{ ...CASH_REFUND, status }]);
      await expect(
        service.requestCancellation('ref-1', { reason: 'Gửi thử yêu cầu hủy' }, KT_CTX),
      ).rejects.toMatchObject({ code: expected });
    });

    it('phiếu cấn trừ mà hóa đơn được cấn trừ đã hoàn tiền vượt phần còn lại -> REFUND_TARGET_HAS_REFUND', async () => {
      const { service, query } = setup();
      query
        .mockResolvedValueOnce([{ id: 'ref-2' }])
        .mockResolvedValueOnce([OFFSET_REFUND])
        .mockResolvedValueOnce([{ id: 'inv-b', code: 'HD-202612-P101', paid_amount: 500000, refunded_amount: 400000 }]);
      await expect(
        service.requestCancellation('ref-2', { reason: 'Cấn trừ nhầm hóa đơn' }, KT_CTX),
      ).rejects.toMatchObject({ code: 'REFUND_TARGET_HAS_REFUND' });
    });
  });

  describe('Duyệt, từ chối', () => {
    it('duyệt phiếu tiền mặt -> yêu cầu APPROVED, phiếu CANCELLED kèm lý do, ghi REFUND_CANCELLED', async () => {
      const { service, query, auditLogsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }]) // lockRow yêu cầu
        .mockResolvedValueOnce([PENDING_REQUEST]) // yêu cầu
        .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }]) // phiếu hoàn
        .mockResolvedValueOnce([{ id: 'inv-a' }]) // lockRow hóa đơn
        .mockResolvedValueOnce([{ id: 'ref-1' }]) // lockRow phiếu hoàn
        .mockResolvedValueOnce(undefined) // update yêu cầu
        .mockResolvedValueOnce(undefined) // update phiếu CANCELLED
        .mockResolvedValueOnce([decided('APPROVED', 'mgr-1', 'Đúng là lập nhầm')]);

      const res = await service.approveCancellation('rcr-1', { note: 'Đúng là lập nhầm' }, QL_CTX);

      expect(res).toMatchObject({ id: 'rcr-1', status: 'APPROVED' });
      expect(query).toHaveBeenCalledWith(expect.stringContaining(`set status = 'CANCELLED'`), [
        'ref-1',
        'Lập nhầm phiếu, khách chưa nhận tiền',
      ]);
      expect(query).not.toHaveBeenCalledWith(expect.stringContaining('update public.payments'), expect.anything());
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        QL_CTX,
        expect.objectContaining({ action: 'REFUND_CANCELLED', entityId: 'ref-1' }),
      );
    });

    it('duyệt phiếu cấn trừ -> hủy luôn thanh toán CREDIT ở hóa đơn được cấn trừ', async () => {
      const { service, query } = setup();
      const offsetRequest = { ...PENDING_REQUEST, refund_id: 'ref-2', refund_number: 'PH-202612-0002', method: 'OFFSET' };
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce([offsetRequest])
        .mockResolvedValueOnce([{ ...OFFSET_REFUND, status: 'PENDING_CANCELLATION' }])
        .mockResolvedValueOnce([{ id: 'inv-a' }]) // lockRow hóa đơn trả thừa
        .mockResolvedValueOnce([{ id: 'inv-b' }]) // lockRow hóa đơn được cấn trừ
        .mockResolvedValueOnce([{ id: 'ref-2' }]) // lockRow phiếu hoàn
        .mockResolvedValueOnce([{ id: 'inv-b', code: 'HD-202612-P101', paid_amount: 700000, refunded_amount: 0 }])
        .mockResolvedValueOnce(undefined) // update yêu cầu
        .mockResolvedValueOnce(undefined) // update phiếu CANCELLED
        .mockResolvedValueOnce(undefined) // update thanh toán CREDIT
        .mockResolvedValueOnce([{ ...decided('APPROVED', 'mgr-1'), refund_id: 'ref-2', method: 'OFFSET' }]);

      await service.approveCancellation('rcr-1', {}, QL_CTX);

      expect(query).toHaveBeenCalledWith(expect.stringContaining('update public.payments'), [
        'pay-credit',
        'Hủy cùng phiếu hoàn PH-202612-0002',
      ]);
    });

    it('từ chối -> yêu cầu REJECTED, phiếu trở về VALID, ghi REFUND_CANCELLATION_REJECTED', async () => {
      const { service, query, auditLogsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce([PENDING_REQUEST])
        .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }])
        .mockResolvedValueOnce([{ id: 'inv-a' }])
        .mockResolvedValueOnce([{ id: 'ref-1' }])
        .mockResolvedValueOnce(undefined) // update yêu cầu
        .mockResolvedValueOnce(undefined) // update phiếu VALID
        .mockResolvedValueOnce([decided('REJECTED', 'mgr-1', 'Khách đã nhận tiền')]);

      const res = await service.rejectCancellation('rcr-1', { note: 'Khách đã nhận tiền' }, QL_CTX);

      expect(res).toMatchObject({ status: 'REJECTED', decisionNote: 'Khách đã nhận tiền' });
      expect(query).toHaveBeenCalledWith(`update public.invoice_refunds set status = 'VALID' where id = $1`, ['ref-1']);
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        QL_CTX,
        expect.objectContaining({ action: 'REFUND_CANCELLATION_REJECTED', entityId: 'ref-1' }),
      );
    });

    it('người gửi không tự duyệt (SELF_APPROVAL_NOT_ALLOWED); yêu cầu đã xử lý trả REQUEST_ALREADY_PROCESSED', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'rcr-1' }]).mockResolvedValueOnce([{ ...PENDING_REQUEST, requested_by: 'dual-1' }]);
      await expect(service.approveCancellation('rcr-1', {}, DUAL_CTX)).rejects.toMatchObject({
        code: 'SELF_APPROVAL_NOT_ALLOWED',
      });

      query.mockResolvedValueOnce([{ id: 'rcr-1' }]).mockResolvedValueOnce([decided('APPROVED', 'mgr-1')]);
      await expect(service.rejectCancellation('rcr-1', { note: 'Thử từ chối lại' }, QL_CTX)).rejects.toMatchObject({
        code: 'REQUEST_ALREADY_PROCESSED',
      });
    });
  });

  describe('Rút lại', () => {
    it('người gửi rút -> WITHDRAWN, phiếu trở về VALID, ghi REFUND_CANCELLATION_WITHDRAWN', async () => {
      const { service, query, auditLogsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce([PENDING_REQUEST])
        .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }])
        .mockResolvedValueOnce([{ id: 'inv-a' }])
        .mockResolvedValueOnce([{ id: 'ref-1' }])
        .mockResolvedValueOnce(undefined) // update yêu cầu
        .mockResolvedValueOnce(undefined) // update phiếu VALID
        .mockResolvedValueOnce([decided('WITHDRAWN', 'acct-1')]);

      const res = await service.withdrawCancellation('rcr-1', KT_CTX);

      expect(res).toMatchObject({ status: 'WITHDRAWN' });
      expect(query).toHaveBeenCalledWith(expect.stringContaining(`set status = 'WITHDRAWN'`), ['rcr-1', 'acct-1']);
      expect(query).toHaveBeenCalledWith(`update public.invoice_refunds set status = 'VALID' where id = $1`, ['ref-1']);
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        KT_CTX,
        expect.objectContaining({ action: 'REFUND_CANCELLATION_WITHDRAWN', entityId: 'ref-1' }),
      );
    });

    it('người khác người gửi không rút được (NOT_REQUESTER)', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'rcr-1' }]).mockResolvedValueOnce([PENDING_REQUEST]);
      await expect(service.withdrawCancellation('rcr-1', DUAL_CTX)).rejects.toMatchObject({ code: 'NOT_REQUESTER' });
    });
  });

  it('chi tiết phiếu hoàn (REF-03) kèm trạng thái và yêu cầu hủy gần nhất', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }])
      .mockResolvedValueOnce([PENDING_REQUEST]);

    const res = await service.findDetail('ref-1');

    expect(res).toMatchObject({
      id: 'ref-1',
      status: 'PENDING_CANCELLATION',
      cancellationRequest: { id: 'rcr-1', status: 'PENDING', requestedBy: { id: 'acct-1' } },
    });
  });
  describe('Thông báo trong ứng dụng', () => {
    it('gửi yêu cầu hủy phiếu hoàn -> báo Quản lý, Chủ nhà (trừ người gửi)', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'ref-1' }])
        .mockResolvedValueOnce([CASH_REFUND])
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([PENDING_REQUEST]);

      await service.requestCancellation('ref-1', { reason: 'Lập nhầm phiếu, khách chưa nhận tiền' }, KT_CTX);

      expect(notificationsService.createForRoles).toHaveBeenCalledWith(
        expect.anything(),
        [Role.MANAGER, Role.OWNER],
        'acct-1',
        expect.objectContaining({ type: 'APPROVAL_REQUESTED', relatedType: 'REFUND_CANCELLATION', relatedId: 'rcr-1' }),
      );
    });

    it('duyệt -> báo kết quả cho người gửi; rút lại -> không báo ai', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce([PENDING_REQUEST])
        .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }])
        .mockResolvedValueOnce([{ id: 'inv-a' }])
        .mockResolvedValueOnce([{ id: 'ref-1' }])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([decided('APPROVED', 'mgr-1')]);
      await service.approveCancellation('rcr-1', {}, QL_CTX);
      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ userId: 'acct-1', type: 'APPROVAL_DECIDED', relatedType: 'REFUND_CANCELLATION', relatedId: 'rcr-1' }),
      );

      notificationsService.create.mockClear();
      query
        .mockResolvedValueOnce([{ id: 'rcr-1' }])
        .mockResolvedValueOnce([PENDING_REQUEST])
        .mockResolvedValueOnce([{ ...CASH_REFUND, status: 'PENDING_CANCELLATION' }])
        .mockResolvedValueOnce([{ id: 'inv-a' }])
        .mockResolvedValueOnce([{ id: 'ref-1' }])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([decided('WITHDRAWN', 'acct-1')]);
      await service.withdrawCancellation('rcr-1', KT_CTX);
      expect(notificationsService.create).not.toHaveBeenCalled();
    });
  });
});
