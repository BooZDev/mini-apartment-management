import type { DataSource, EntityManager } from 'typeorm';
import { AdjustmentsService } from 'src/adjustments/adjustments.service';
import type { AdjustmentRow } from 'src/adjustments/adjustment-view';
import { ApprovalStatus } from 'src/adjustments/dto/adjustment.dto';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import type { NotificationsService } from 'src/notifications/notifications.service';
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
    requestId: 'req-us17',
  };
}

const KT_CTX = makeCtx('acct-1', 'ketoan01', [Role.ACCOUNTANT]);
const QL_CTX = makeCtx('mgr-1', 'quanly01', [Role.MANAGER]);
const DUAL_CTX = makeCtx('dual-1', 'qlketoan01', [Role.MANAGER, Role.ACCOUNTANT]);

const PENDING_ROW: AdjustmentRow = {
  id: 'adj-1',
  invoice_id: 'inv-1',
  invoice_code: 'HD-202611-P101',
  amount: -200000,
  reason: 'Ghi nhầm chỉ số điện thừa 50 số',
  status: ApprovalStatus.PENDING,
  requested_by: 'acct-1',
  requested_by_name: 'Kế toán',
  requested_at: new Date('2026-11-10T03:00:00Z'),
  decided_by: null,
  decided_by_name: null,
  decided_at: null,
  decision_note: null,
};

describe('US-17: Lập và duyệt phiếu điều chỉnh hóa đơn', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const notificationsService = { create: jest.fn().mockResolvedValue(undefined), createForRoles: jest.fn().mockResolvedValue(undefined) };
    const service = new AdjustmentsService(
      dataSource,
      auditLogsService as unknown as AuditLogsService,
      notificationsService as unknown as NotificationsService,
    );
    return { service, query, auditLogsService, notificationsService };
  }

  it('Kế toán lập phiếu điều chỉnh hợp lệ ở trạng thái PENDING và ghi nhật ký ADJUSTMENT_CREATED (AC-17-01)', async () => {
    const { service, query, auditLogsService } = setup();
    query
      .mockResolvedValueOnce([{ code: 'HD-202611-P101' }]) // check invoice exists
      .mockResolvedValueOnce([{ id: 'adj-1' }]) // insert
      .mockResolvedValueOnce([PENDING_ROW]); // findOne

    const res = await service.create(
      'inv-1',
      { amount: -200000, reason: 'Ghi nhầm chỉ số điện thừa 50 số' },
      KT_CTX,
    );

    expect(res).toMatchObject({ id: 'adj-1', invoiceCode: 'HD-202611-P101', amount: -200000, status: 'PENDING' });
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      KT_CTX,
      expect.objectContaining({
        action: 'ADJUSTMENT_CREATED',
        entityType: 'INVOICE_ADJUSTMENT',
        entityId: 'adj-1',
      }),
    );
  });

  it('trả 404 RESOURCE_NOT_FOUND khi lập phiếu cho hóa đơn không tồn tại', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([]);
    await expect(
      service.create('inv-missing', { amount: -100000, reason: 'Không tìm thấy hóa đơn' }, KT_CTX),
    ).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('Quản lý duyệt phiếu điều chỉnh chuyển APPROVED và ghi nhật ký ADJUSTMENT_APPROVED (AC-17-04)', async () => {
    const { service, query, auditLogsService } = setup();
    const approvedRow: AdjustmentRow = {
      ...PENDING_ROW,
      status: ApprovalStatus.APPROVED,
      decided_by: 'mgr-1',
      decided_by_name: 'Quản lý',
      decided_at: new Date('2026-11-10T04:00:00Z'),
      decision_note: 'Đã đối chiếu công tơ',
    };
    query
      .mockResolvedValueOnce([{ id: 'adj-1' }]) // lockRow
      .mockResolvedValueOnce([PENDING_ROW]) // findOne before
      .mockResolvedValueOnce(undefined) // update
      .mockResolvedValueOnce([approvedRow]); // findOne after

    const res = await service.approve('adj-1', { note: 'Đã đối chiếu công tơ' }, QL_CTX);

    expect(res).toMatchObject({ id: 'adj-1', status: 'APPROVED', decisionNote: 'Đã đối chiếu công tơ' });
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      QL_CTX,
      expect.objectContaining({
        action: 'ADJUSTMENT_APPROVED',
        entityType: 'INVOICE_ADJUSTMENT',
        entityId: 'adj-1',
      }),
    );
  });

  it('chặn người lập phiếu tự duyệt phiếu của chính mình (SELF_APPROVAL_NOT_ALLOWED, D-16, AC-17-06)', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ id: 'adj-self' }])
      .mockResolvedValueOnce([{ ...PENDING_ROW, id: 'adj-self', requested_by: 'dual-1' }]);

    await expect(service.approve('adj-self', {}, DUAL_CTX)).rejects.toMatchObject({
      code: 'SELF_APPROVAL_NOT_ALLOWED',
    });
  });

  it('chặn duyệt hoặc từ chối lại phiếu đã được xử lý (REQUEST_ALREADY_PROCESSED, AC-17-06)', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ id: 'adj-done' }])
      .mockResolvedValueOnce([{ ...PENDING_ROW, id: 'adj-done', status: ApprovalStatus.APPROVED }]);

    await expect(service.approve('adj-done', {}, QL_CTX)).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_PROCESSED',
    });
  });

  it('Quản lý từ chối phiếu điều chỉnh kèm lý do chuyển REJECTED và ghi ADJUSTMENT_REJECTED (AC-17-05)', async () => {
    const { service, query, auditLogsService } = setup();
    const rejectedRow: AdjustmentRow = {
      ...PENDING_ROW,
      status: ApprovalStatus.REJECTED,
      decided_by: 'mgr-1',
      decided_by_name: 'Quản lý',
      decided_at: new Date('2026-11-10T04:00:00Z'),
      decision_note: 'Số liệu công tơ đã đúng',
    };
    query
      .mockResolvedValueOnce([{ id: 'adj-1' }])
      .mockResolvedValueOnce([PENDING_ROW])
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce([rejectedRow]);

    const res = await service.reject('adj-1', { note: 'Số liệu công tơ đã đúng' }, QL_CTX);

    expect(res).toMatchObject({ status: 'REJECTED', decisionNote: 'Số liệu công tơ đã đúng' });
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      QL_CTX,
      expect.objectContaining({ action: 'ADJUSTMENT_REJECTED', entityId: 'adj-1' }),
    );
  });

  it('findAll lọc theo trạng thái và hóa đơn, trả kết quả phân trang', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([{ ...PENDING_ROW, total: 1 }]);

    const res = await service.findAll({ status: ApprovalStatus.PENDING, invoiceId: 'inv-1', page: 1, pageSize: 20 });
    expect(res.data).toHaveLength(1);
    expect(res.meta).toEqual({ page: 1, pageSize: 20, totalItems: 1, totalPages: 1 });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('a.status = $1'), ['PENDING', 'inv-1', 20, 0]);
  });
  describe('Rút lại phiếu đang chờ duyệt', () => {
    it('người lập rút phiếu PENDING -> WITHDRAWN, ghi nhật ký ADJUSTMENT_WITHDRAWN', async () => {
      const { service, query, auditLogsService } = setup();
      const withdrawn = { ...PENDING_ROW, status: 'WITHDRAWN', decided_by: 'acct-1', decided_by_name: 'Kế toán', decided_at: new Date('2026-11-10T04:00:00Z') };
      query
        .mockResolvedValueOnce([{ id: 'adj-1' }]) // lockRow
        .mockResolvedValueOnce([PENDING_ROW]) // findOne trước
        .mockResolvedValueOnce(undefined) // update
        .mockResolvedValueOnce([withdrawn]); // findOne sau

      const res = await service.withdraw('adj-1', KT_CTX);

      expect(res).toMatchObject({ id: 'adj-1', status: 'WITHDRAWN', decidedBy: { id: 'acct-1' } });
      expect(query).toHaveBeenCalledWith(expect.stringContaining(`set status = 'WITHDRAWN'`), ['adj-1', 'acct-1']);
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        KT_CTX,
        expect.objectContaining({ action: 'ADJUSTMENT_WITHDRAWN', entityId: 'adj-1' }),
      );
    });

    it('người khác người lập không rút được (NOT_REQUESTER)', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'adj-1' }]).mockResolvedValueOnce([PENDING_ROW]);
      await expect(service.withdraw('adj-1', DUAL_CTX)).rejects.toMatchObject({ code: 'NOT_REQUESTER' });
    });

    it('phiếu đã xử lý không rút được (REQUEST_ALREADY_PROCESSED)', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'adj-1' }]).mockResolvedValueOnce([{ ...PENDING_ROW, status: 'APPROVED' }]);
      await expect(service.withdraw('adj-1', KT_CTX)).rejects.toMatchObject({ code: 'REQUEST_ALREADY_PROCESSED' });
    });
  });
  describe('Thông báo trong ứng dụng', () => {
    it('lập phiếu -> báo Quản lý, Chủ nhà (trừ người lập)', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ code: 'HD-202611-P101' }])
        .mockResolvedValueOnce([{ id: 'adj-1' }])
        .mockResolvedValueOnce([PENDING_ROW]);

      await service.create('inv-1', { amount: -200000, reason: 'Ghi nhầm chỉ số điện thừa 50 số' }, KT_CTX);

      expect(notificationsService.createForRoles).toHaveBeenCalledWith(
        expect.anything(),
        [Role.MANAGER, Role.OWNER],
        'acct-1',
        expect.objectContaining({ type: 'APPROVAL_REQUESTED', relatedType: 'ADJUSTMENT', relatedId: 'adj-1' }),
      );
    });

    it('từ chối -> báo kết quả kèm lý do cho người lập', async () => {
      const { service, query, notificationsService } = setup();
      query
        .mockResolvedValueOnce([{ id: 'adj-1' }])
        .mockResolvedValueOnce([PENDING_ROW])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([{ ...PENDING_ROW, status: ApprovalStatus.REJECTED, decided_by: 'mgr-1', decided_by_name: 'Quản lý', decided_at: new Date(), decision_note: 'Sai số tiền' }]);

      await service.reject('adj-1', { note: 'Sai số tiền' }, QL_CTX);

      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          userId: 'acct-1',
          type: 'APPROVAL_DECIDED',
          relatedType: 'ADJUSTMENT',
          relatedId: 'adj-1',
          message: expect.stringContaining('Sai số tiền'),
        }),
      );
    });

    it('người lập tự từ chối phiếu của mình -> không tự báo cho mình', async () => {
      const { service, query, notificationsService } = setup();
      const own = { ...PENDING_ROW, requested_by: 'dual-1' };
      query
        .mockResolvedValueOnce([{ id: 'adj-1' }])
        .mockResolvedValueOnce([own])
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce([{ ...own, status: ApprovalStatus.REJECTED, decided_by: 'dual-1', decided_by_name: 'qlketoan01', decided_at: new Date(), decision_note: 'Lập nhầm' }]);

      await service.reject('adj-1', { note: 'Lập nhầm' }, DUAL_CTX);

      expect(notificationsService.create).not.toHaveBeenCalled();
    });
  });
});
