import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { BillingPeriodsService } from 'src/billing/billing-periods.service';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import type { IdempotencyService } from 'src/idempotency/idempotency.service';
import type { NotificationsService } from 'src/notifications/notifications.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

const CTX: RequestContext = {
  user: {
    id: 'manager-1',
    username: 'quanly01',
    fullName: 'Quản lý',
    roles: [Role.MANAGER],
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    tenant: null,
    sessionId: 'sess-1',
  },
  requestId: 'req-us16',
};

const PERIOD_ROW = {
  id: 'period-1',
  period: '2026-11',
  billing_date: '2026-11-05',
  due_date: '2026-11-15',
  created_by: 'acct-1',
  created_by_name: 'Kế toán',
  created_at: new Date('2026-11-01T00:00:00Z'),
  eligible_room_count: 2,
  issued_invoice_count: 1,
};

describe('US-16: Thêm và xóa khoản phát sinh trước khi phát hành hóa đơn', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const calculator = {
      billableContracts: jest.fn(),
    } as unknown as BillingCalculatorService;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const notificationsService = { create: jest.fn() } as unknown as NotificationsService;
    const idempotencyService = { runEach: jest.fn() } as unknown as IdempotencyService;
    const service = new BillingPeriodsService(
      dataSource,
      calculator,
      auditLogsService as unknown as AuditLogsService,
      notificationsService,
      idempotencyService,
    );
    return { service, query, calculator, auditLogsService };
  }

  it('thêm khoản phát sinh hợp lệ cho phòng chưa phát hành hóa đơn và ghi nhật ký EXTRA_CHARGE_CREATED (AC-16-01)', async () => {
    const { service, query, calculator, auditLogsService } = setup();
    query
      .mockResolvedValueOnce([PERIOD_ROW]) // findOne period
      .mockResolvedValueOnce([{ id: 'room-1' }]) // lockRow rooms
      .mockResolvedValueOnce([]) // assertNotIssued
      .mockResolvedValueOnce([{ id: 'extra-1' }]); // insert extra_charges
    (calculator.billableContracts as jest.Mock).mockResolvedValueOnce([{ id: 'contract-1', room_code: 'P101' }]);

    const res = await service.createExtraCharge(
      'period-1',
      { roomId: 'room-1', description: 'Sửa vòi nước', amount: 150000 },
      CTX,
    );

    expect(res).toEqual({ id: 'extra-1', roomId: 'room-1', description: 'Sửa vòi nước', amount: 150000 });
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'EXTRA_CHARGE_CREATED',
        entityType: 'EXTRA_CHARGE',
        entityId: 'extra-1',
      }),
    );
  });

  it('chặn thêm khoản phát sinh khi phòng đã phát hành hóa đơn kỳ đó (PERIOD_ALREADY_ISSUED, AC-16-03)', async () => {
    const { service, query, calculator } = setup();
    query
      .mockResolvedValueOnce([PERIOD_ROW])
      .mockResolvedValueOnce([{ id: 'room-2' }])
      .mockResolvedValueOnce([{ '?column?': 1 }]); // assertNotIssued -> found invoice
    (calculator.billableContracts as jest.Mock).mockResolvedValueOnce([{ id: 'contract-2', room_code: 'P102' }]);

    await expect(
      service.createExtraCharge('period-1', { roomId: 'room-2', description: 'Sửa khóa', amount: 50000 }, CTX),
    ).rejects.toMatchObject({ code: 'PERIOD_ALREADY_ISSUED' });
  });

  it('chặn thêm khoản phát sinh cho phòng trống không có hợp đồng (ROOM_NOT_OCCUPIED, AC-16-05)', async () => {
    const { service, query, calculator } = setup();
    query.mockResolvedValueOnce([PERIOD_ROW]).mockResolvedValueOnce([{ id: 'room-3' }]);
    (calculator.billableContracts as jest.Mock).mockResolvedValueOnce([]);

    await expect(
      service.createExtraCharge('period-1', { roomId: 'room-3', description: 'Phí sửa chữa', amount: 100000 }, CTX),
    ).rejects.toMatchObject({ code: 'ROOM_NOT_OCCUPIED' });
  });

  it('trả 404 PERIOD_NOT_FOUND khi kỳ hóa đơn không tồn tại và RESOURCE_NOT_FOUND khi phòng không tồn tại', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([]);
    await expect(
      service.createExtraCharge('period-missing', { roomId: 'room-1', description: 'Test', amount: 10000 }, CTX),
    ).rejects.toMatchObject({ code: 'PERIOD_NOT_FOUND' });

    query.mockResolvedValueOnce([PERIOD_ROW]).mockResolvedValueOnce([]);
    await expect(
      service.createExtraCharge('period-1', { roomId: 'room-missing', description: 'Test', amount: 10000 }, CTX),
    ).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('xóa khoản phát sinh chưa phát hành và ghi nhật ký EXTRA_CHARGE_DELETED (AC-16-04)', async () => {
    const { service, query, auditLogsService } = setup();
    query
      .mockResolvedValueOnce([{ room_id: 'room-1', description: 'Thay bóng đèn', amount: 80000 }]) // select extra
      .mockResolvedValueOnce([]) // assertNotIssued
      .mockResolvedValueOnce(undefined); // delete

    await service.deleteExtraCharge('period-1', 'extra-1', CTX);

    expect(query).toHaveBeenCalledWith('delete from public.extra_charges where id = $1', ['extra-1']);
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'EXTRA_CHARGE_DELETED',
        entityType: 'EXTRA_CHARGE',
        entityId: 'extra-1',
      }),
    );
  });

  it('chặn xóa khoản phát sinh đã phát hành hóa đơn (PERIOD_ALREADY_ISSUED) hoặc không tồn tại (RESOURCE_NOT_FOUND)', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([]);
    await expect(service.deleteExtraCharge('period-1', 'extra-missing', CTX)).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });

    query
      .mockResolvedValueOnce([{ room_id: 'room-2', description: 'Sửa khóa', amount: 120000 }])
      .mockResolvedValueOnce([{ '?column?': 1 }]);
    await expect(service.deleteExtraCharge('period-1', 'extra-2', CTX)).rejects.toMatchObject({
      code: 'PERIOD_ALREADY_ISSUED',
    });
  });
});
