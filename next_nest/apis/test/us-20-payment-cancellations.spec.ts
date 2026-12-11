import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import type { IdempotencyService } from 'src/idempotency/idempotency.service';
import type { NotificationsService } from 'src/notifications/notifications.service';
import type { PaymentRow } from 'src/payments/payment-view';
import { PaymentsService } from 'src/payments/payments.service';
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
    requestId: 'req-us20',
  };
}

const KT_CTX = makeCtx('acct-1', 'ketoan01', [Role.ACCOUNTANT]);
const QL_CTX = makeCtx('mgr-1', 'quanly01', [Role.MANAGER]);
const DUAL_CTX = makeCtx('dual-1', 'qlketoan01', [Role.MANAGER, Role.ACCOUNTANT]);

const VALID_PAYMENT: PaymentRow = {
  id: 'pay-1',
  receipt_number: 'BL-202611-001',
  invoice_id: 'inv-1',
  invoice_code: 'HD-202611-P101',
  contract_id: 'contract-1',
  room_code: 'P101',
  amount: 2000000,
  method: 'BANK_TRANSFER',
  reference_code: 'FT123',
  payer_occupant_id: 'occ-1',
  payer_name: 'Nguyễn Văn A',
  paid_on: '2026-11-10',
  note: null,
  status: 'VALID',
  recorded_by: 'acct-1',
  recorded_by_name: 'Kế toán',
  recorded_at: new Date('2026-11-10T03:00:00Z'),
  cancelled_at: null,
  cancel_reason: null,
};

const PENDING_CANCELLATION_ROW = {
  id: 'cancel-1',
  payment_id: 'pay-1',
  receipt_number: 'BL-202611-001',
  invoice_code: 'HD-202611-P101',
  amount: 2000000,
  reason: 'Ghi nhầm số tiền chuyển khoản',
  status: 'PENDING',
  requested_by: 'acct-1',
  requested_by_name: 'Kế toán',
  requested_at: new Date('2026-11-11T03:00:00Z'),
  decided_by: null,
  decided_by_name: null,
  decided_at: null,
  decision_note: null,
};

describe('US-20: Gửi và duyệt yêu cầu hủy thanh toán', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const idempotencyService = { runEach: jest.fn() } as unknown as IdempotencyService;
    const notificationsService = { create: jest.fn().mockResolvedValue(undefined), createForRoles: jest.fn().mockResolvedValue(undefined) };
    const service = new PaymentsService(
      dataSource,
      auditLogsService as unknown as AuditLogsService,
      idempotencyService,
      notificationsService as unknown as NotificationsService,
    );
    return { service, query, auditLogsService, notificationsService };
  }

  it('Kế toán gửi yêu cầu hủy thanh toán hợp lệ -> PENDING_CANCELLATION và ghi nhật ký (AC-20-01)', async () => {
    const { service, query, auditLogsService } = setup();
    query
      .mockResolvedValueOnce([{ id: 'pay-1' }]) // lockRow payments
      .mockResolvedValueOnce([VALID_PAYMENT]) // findOne payment
      .mockResolvedValueOnce([{ id: 'inv-1', paid_amount: 3500000, refunded_amount: 0 }]) // invoice
      .mockResolvedValueOnce([{ id: 'cancel-1' }]) // insert request
      .mockResolvedValueOnce(undefined) // update payment status
      .mockResolvedValueOnce([PENDING_CANCELLATION_ROW]); // findCancellation

    const res = await service.requestCancellation('pay-1', { reason: 'Ghi nhầm số tiền chuyển khoản' }, KT_CTX);

    expect(res).toMatchObject({ id: 'cancel-1', status: 'PENDING', receiptNumber: 'BL-202611-001' });
    expect(query).toHaveBeenCalledWith(
      `update public.payments set status = 'PENDING_CANCELLATION' where id = $1`,
      ['pay-1'],
    );
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      KT_CTX,
      expect.objectContaining({ action: 'PAYMENT_CANCELLATION_REQUESTED', entityId: 'pay-1' }),
    );
  });

  it.each([
    ['DEPOSIT', 'PAYMENT_NOT_CANCELLABLE'],
    ['CREDIT', 'PAYMENT_NOT_CANCELLABLE'],
  ])('chặn hủy khoản cấn trừ loại %s (BR-38, AC-20-03)', async (method, expectedCode) => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([{ id: 'pay-dep' }]).mockResolvedValueOnce([{ ...VALID_PAYMENT, id: 'pay-dep', method }]);

    await expect(
      service.requestCancellation('pay-dep', { reason: 'Thử hủy khoản cấn trừ' }, KT_CTX),
    ).rejects.toMatchObject({ code: expectedCode });
  });

  it('chặn gửi yêu cầu hủy cho thanh toán đã CANCELLED hoặc đang PENDING_CANCELLATION (AC-20-03)', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([{ id: 'pay-c' }]).mockResolvedValueOnce([{ ...VALID_PAYMENT, status: 'CANCELLED' }]);
    await expect(
      service.requestCancellation('pay-c', { reason: 'Thử hủy lại' }, KT_CTX),
    ).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_CANCELLED' });

    query
      .mockResolvedValueOnce([{ id: 'pay-p' }])
      .mockResolvedValueOnce([{ ...VALID_PAYMENT, status: 'PENDING_CANCELLATION' }]);
    await expect(
      service.requestCancellation('pay-p', { reason: 'Gửi trùng yêu cầu' }, KT_CTX),
    ).rejects.toMatchObject({ code: 'CANCELLATION_ALREADY_PENDING' });
  });

  it('chặn hủy thanh toán khi hóa đơn đã hoàn tiền làm paidAmount < refundedAmount (PAYMENT_HAS_REFUND, BR-39)', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ id: 'pay-1' }])
      .mockResolvedValueOnce([{ ...VALID_PAYMENT, amount: 3500000 }])
      .mockResolvedValueOnce([{ id: 'inv-1', paid_amount: 3500000, refunded_amount: 300000 }]);

    await expect(
      service.requestCancellation('pay-1', { reason: 'Hủy giao dịch đã hoàn tiền' }, KT_CTX),
    ).rejects.toMatchObject({ code: 'PAYMENT_HAS_REFUND' });
  });

  it('Quản lý duyệt hủy -> payment CANCELLED và ghi nhật ký PAYMENT_CANCELLED (AC-20-04)', async () => {
    const { service, query, auditLogsService } = setup();
    const approvedRow = {
      ...PENDING_CANCELLATION_ROW,
      status: 'APPROVED',
      decided_by: 'mgr-1',
      decided_by_name: 'Quản lý',
      decided_at: new Date('2026-11-11T04:00:00Z'),
      decision_note: 'Xác nhận sai số tiền',
    };
    query
      .mockResolvedValueOnce([{ id: 'cancel-1' }]) // lockRow
      .mockResolvedValueOnce([PENDING_CANCELLATION_ROW]) // findCancellation before
      .mockResolvedValueOnce(undefined) // update request
      .mockResolvedValueOnce(undefined) // update payment CANCELLED
      .mockResolvedValueOnce([approvedRow]); // findCancellation after

    const res = await service.approveCancellation('cancel-1', { note: 'Xác nhận sai số tiền' }, QL_CTX);

    expect(res).toMatchObject({ id: 'cancel-1', status: 'APPROVED' });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining(`set status = 'CANCELLED'`),
      ['pay-1', 'Ghi nhầm số tiền chuyển khoản'],
    );
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      QL_CTX,
      expect.objectContaining({ action: 'PAYMENT_CANCELLED', entityId: 'pay-1' }),
    );
  });

  it('Quản lý từ chối hủy -> payment quay về VALID và ghi PAYMENT_CANCELLATION_REJECTED (AC-20-05)', async () => {
    const { service, query, auditLogsService } = setup();
    const rejectedRow = {
      ...PENDING_CANCELLATION_ROW,
      status: 'REJECTED',
      decided_by: 'mgr-1',
      decided_by_name: 'Quản lý',
      decided_at: new Date('2026-11-11T04:00:00Z'),
      decision_note: 'Sao kê khớp',
    };
    query
      .mockResolvedValueOnce([{ id: 'cancel-1' }])
      .mockResolvedValueOnce([PENDING_CANCELLATION_ROW])
      .mockResolvedValueOnce(undefined) // update request
      .mockResolvedValueOnce(undefined) // update payment back to VALID
      .mockResolvedValueOnce([rejectedRow]);

    const res = await service.rejectCancellation('cancel-1', { note: 'Sao kê khớp' }, QL_CTX);

    expect(res).toMatchObject({ status: 'REJECTED', decisionNote: 'Sao kê khớp' });
    expect(query).toHaveBeenCalledWith(`update public.payments set status = 'VALID' where id = $1`, ['pay-1']);
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      QL_CTX,
      expect.objectContaining({ action: 'PAYMENT_CANCELLATION_REJECTED', entityId: 'pay-1' }),
    );
  });

  it('chi tiết thanh toán (PAY-03) kèm yêu cầu hủy gần nhất: lý do, người gửi, người duyệt', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ ...VALID_PAYMENT, status: 'PENDING_CANCELLATION' }]) // findOne payment
      .mockResolvedValueOnce([PENDING_CANCELLATION_ROW]); // yêu cầu hủy gần nhất

    const res = await service.findDetail('pay-1');

    expect(res).toMatchObject({
      id: 'pay-1',
      status: 'PENDING_CANCELLATION',
      cancellationRequest: {
        id: 'cancel-1',
        status: 'PENDING',
        reason: 'Ghi nhầm số tiền chuyển khoản',
        requestedBy: { id: 'acct-1', fullName: 'Kế toán' },
        decidedBy: null,
      },
    });
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('order by c.requested_at desc'), ['pay-1']);
  });

  it('chi tiết thanh toán chưa từng có yêu cầu hủy thì cancellationRequest là null', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([VALID_PAYMENT]).mockResolvedValueOnce([]);

    const res = await service.findDetail('pay-1');

    expect(res).toMatchObject({ id: 'pay-1', status: 'VALID', cancellationRequest: null });
  });

  it('chặn tự duyệt yêu cầu hủy mình gửi (SELF_APPROVAL_NOT_ALLOWED, D-16) và xử lý lại yêu cầu đã đóng', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ id: 'cancel-self' }])
      .mockResolvedValueOnce([{ ...PENDING_CANCELLATION_ROW, id: 'cancel-self', requested_by: 'dual-1' }]);
    await expect(service.approveCancellation('cancel-self', {}, DUAL_CTX)).rejects.toMatchObject({
      code: 'SELF_APPROVAL_NOT_ALLOWED',
    });

    query
      .mockResolvedValueOnce([{ id: 'cancel-done' }])
      .mockResolvedValueOnce([{ ...PENDING_CANCELLATION_ROW, id: 'cancel-done', status: 'APPROVED' }]);
    await expect(service.approveCancellation('cancel-done', {}, QL_CTX)).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_PROCESSED',
    });
  });
  describe('Rút lại yêu cầu hủy đang chờ duyệt', () => {
    it('Kế toán rút yêu cầu của mình -> WITHDRAWN, thanh toán trở về VALID, ghi PAYMENT_CANCELLATION_WITHDRAWN', async () => {
      const { service, query, auditLogsService } = setup();
      const withdrawn = { ...PENDING_CANCELLATION_ROW, status: 'WITHDRAWN', decided_by: 'acct-1', decided_by_name: 'Kế toán', decided_at: new Date('2026-11-11T04:00:00Z') };
      query
        .mockResolvedValueOnce([{ id: 'cancel-1' }]) // lockRow
        .mockResolvedValueOnce([PENDING_CANCELLATION_ROW]) // findCancellation trước
        .mockResolvedValueOnce(undefined) // update yêu cầu
        .mockResolvedValueOnce(undefined) // update thanh toán VALID
        .mockResolvedValueOnce([withdrawn]); // findCancellation sau

      const res = await service.withdrawCancellation('cancel-1', KT_CTX);

      expect(res).toMatchObject({ id: 'cancel-1', status: 'WITHDRAWN' });
      expect(query).toHaveBeenCalledWith(expect.stringContaining(`set status = 'WITHDRAWN'`), ['cancel-1', 'acct-1']);
      expect(query).toHaveBeenCalledWith(`update public.payments set status = 'VALID' where id = $1`, ['pay-1']);
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        KT_CTX,
        expect.objectContaining({ action: 'PAYMENT_CANCELLATION_WITHDRAWN', entityId: 'pay-1' }),
      );
    });

    it('người khác người gửi không rút được (NOT_REQUESTER)', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'cancel-1' }]).mockResolvedValueOnce([PENDING_CANCELLATION_ROW]);
      await expect(service.withdrawCancellation('cancel-1', DUAL_CTX)).rejects.toMatchObject({ code: 'NOT_REQUESTER' });
    });

    it('yêu cầu đã xử lý không rút được (REQUEST_ALREADY_PROCESSED)', async () => {
      const { service, query } = setup();
      query
        .mockResolvedValueOnce([{ id: 'cancel-1' }])
        .mockResolvedValueOnce([{ ...PENDING_CANCELLATION_ROW, status: 'REJECTED' }]);
      await expect(service.withdrawCancellation('cancel-1', KT_CTX)).rejects.toMatchObject({ code: 'REQUEST_ALREADY_PROCESSED' });
    });
  });
  describe('Thông báo trong ứng dụng', () => {
    it('gửi yêu cầu hủy -> báo Quản lý, Chủ nhà (trừ người gửi)', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'pay-1' }])
        .mockResolvedValueOnce([VALID_PAYMENT])
        .mockResolvedValueOnce([{ id: 'inv-1', paid_amount: 3500000, refunded_amount: 0 }])
        .mockResolvedValueOnce([{ id: 'cancel-1' }])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([PENDING_CANCELLATION_ROW]);

      await service.requestCancellation('pay-1', { reason: 'Ghi nhầm số tiền chuyển khoản' }, KT_CTX);

      expect(notificationsService.createForRoles).toHaveBeenCalledWith(
        expect.anything(),
        [Role.MANAGER, Role.OWNER],
        'acct-1',
        expect.objectContaining({ type: 'APPROVAL_REQUESTED', relatedType: 'PAYMENT_CANCELLATION', relatedId: 'cancel-1' }),
      );
    });

    it('duyệt -> báo kết quả cho người gửi', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'cancel-1' }])
        .mockResolvedValueOnce([PENDING_CANCELLATION_ROW])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([{ ...PENDING_CANCELLATION_ROW, status: 'APPROVED', decided_by: 'mgr-1', decided_by_name: 'Quản lý', decided_at: new Date() }]);

      await service.approveCancellation('cancel-1', {}, QL_CTX);

      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ userId: 'acct-1', type: 'APPROVAL_DECIDED', relatedType: 'PAYMENT_CANCELLATION', relatedId: 'cancel-1' }),
      );
    });

    it('rút lại -> không báo ai', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'cancel-1' }])
        .mockResolvedValueOnce([PENDING_CANCELLATION_ROW])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([{ ...PENDING_CANCELLATION_ROW, status: 'WITHDRAWN', decided_by: 'acct-1', decided_by_name: 'Kế toán', decided_at: new Date() }]);

      await service.withdrawCancellation('cancel-1', KT_CTX);

      expect(notificationsService.create).not.toHaveBeenCalled();
      expect(notificationsService.createForRoles).not.toHaveBeenCalled();
    });
  });
});
