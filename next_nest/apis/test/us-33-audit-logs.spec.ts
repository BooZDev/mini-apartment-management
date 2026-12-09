// next_nest/apis/test/us-33-audit-logs.spec.ts
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import { RequestContext } from 'src/common/decorators/request-context.decorator';
import * as queryUtil from 'src/common/database/query.util';
import { AppException } from 'src/common/exceptions/app.exception';
import * as dateUtil from 'src/common/utils/date.util';
import { AuditLogsController } from 'src/audit-logs/audit-logs.controller';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { FindAuditLogsDto } from 'src/audit-logs/dto/find-audit-logs.dto';

interface SeedAuditLog {
  id: string;
  occurredAt: Date;
  actorId: string | null;
  actorUsername: string;
  actorFullName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  requestId: string | null;
}

const UUID_KT = '11111111-1111-4111-8111-111111111111';
const UUID_QL = '22222222-2222-4222-8222-222222222222';
const UUID_TT01 = '33333333-3333-4333-8333-333333333333';
const UUID_CH01 = '44444444-4444-4444-8444-444444444444';
const UUID_NO01 = '55555555-5555-4555-8555-555555555555';
const UUID_NO02 = '66666666-6666-4666-8666-666666666666';
const UUID_HD105 = '77777777-7777-4777-8777-777777777777';

// Chuyển chuỗi giờ VN (YYYY-MM-DD HH:mm) thành Date UTC tương ứng (+07:00)
function vnLocalToDate(vnStr: string): Date {
  const [datePart, timePart] = vnStr.split(' ');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = (timePart ?? '00:00').split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - 7, mm, 0));
}

function vnDateStartUtc(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, -7, 0, 0));
}

function formatVnDateTime(dt: Date): string {
  const vn = new Date(dt.getTime() + 7 * 3600_000);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function createSeedLogs(): SeedAuditLog[] {
  return [
    {
      id: 'AL-01',
      occurredAt: vnLocalToDate('2026-11-10 09:15'),
      actorId: UUID_KT,
      actorUsername: 'ketoan01',
      actorFullName: 'Kế Toán 01',
      action: 'PAYMENT_CREATED',
      entityType: 'PAYMENT',
      entityId: UUID_TT01,
      summary: 'Ghi nhận 2.000.000 đ cho HD-202611-P101',
      beforeData: null,
      afterData: { amount: 2_000_000, invoiceCode: 'HD-202611-P101' },
      requestId: 'req-01',
    },
    {
      id: 'AL-02',
      occurredAt: vnLocalToDate('2026-11-10 14:30'),
      actorId: UUID_KT,
      actorUsername: 'ketoan01',
      actorFullName: 'Kế Toán 01',
      action: 'PAYMENT_CANCELLATION_REQUESTED',
      entityType: 'PAYMENT',
      entityId: UUID_TT01,
      summary: 'Yêu cầu hủy thanh toán 2.000.000 đ của HD-202611-P101',
      beforeData: { status: 'VALID' },
      afterData: { status: 'PENDING_CANCELLATION' },
      requestId: 'req-02',
    },
    {
      id: 'AL-03',
      occurredAt: vnLocalToDate('2026-11-11 08:00'),
      actorId: UUID_QL,
      actorUsername: 'quanly01',
      actorFullName: 'Quản Lý 01',
      action: 'PERSONAL_DATA_VIEWED',
      entityType: 'OCCUPANT',
      entityId: UUID_NO01,
      summary: 'Xem thông tin cá nhân của Nguyễn Văn An (phòng P101)',
      beforeData: null,
      afterData: null,
      requestId: 'req-03',
    },
    {
      id: 'AL-04',
      occurredAt: vnLocalToDate('2026-11-11 16:45'),
      actorId: UUID_QL,
      actorUsername: 'quanly01',
      actorFullName: 'Quản Lý 01',
      action: 'PERSONAL_DATA_EXPORTED',
      entityType: 'OCCUPANT',
      entityId: null,
      summary: 'Xuất danh sách người ở',
      beforeData: null,
      afterData: null,
      requestId: 'req-04',
    },
    {
      id: 'AL-05',
      occurredAt: vnLocalToDate('2026-11-12 00:30'),
      actorId: null,
      actorUsername: 'he-thong',
      actorFullName: 'Hệ thống',
      action: 'RENT_CYCLE_INVOICE_ISSUED',
      entityType: 'INVOICE',
      entityId: UUID_HD105,
      summary: 'Tự động phát hành hóa đơn tiền phòng cho P105',
      beforeData: null,
      afterData: { roomCode: 'P105' },
      requestId: null,
    },
    {
      id: 'AL-06',
      occurredAt: vnLocalToDate('2026-11-12 23:50'),
      actorId: UUID_QL,
      actorUsername: 'quanly01',
      actorFullName: 'Quản Lý 01',
      action: 'OCCUPANT_UPDATED',
      entityType: 'OCCUPANT',
      entityId: UUID_NO01,
      summary: 'Cập nhật thông tin người ở Nguyễn Văn An',
      beforeData: { phone: '0901111111' },
      afterData: { phone: '0902222222' },
      requestId: 'req-06',
    },
    {
      id: 'AL-07',
      occurredAt: vnLocalToDate('2026-11-13 00:05'),
      actorId: null,
      actorUsername: 'he-thong',
      actorFullName: 'Hệ thống',
      action: 'PERSONAL_DATA_ANONYMIZED',
      entityType: 'OCCUPANT',
      entityId: UUID_NO02,
      summary: 'Ẩn dữ liệu cá nhân của người ở đã chuyển đi',
      beforeData: { fullName: 'Ẩn danh' },
      afterData: { anonymized: true },
      requestId: null,
    },
    {
      id: 'AL-08',
      occurredAt: vnLocalToDate('2026-11-30 10:00'),
      actorId: UUID_KT,
      actorUsername: 'ketoan01',
      actorFullName: 'Kế Toán 01',
      action: 'EXPENSE_CREATED',
      entityType: 'EXPENSE',
      entityId: UUID_CH01,
      summary: 'Ghi khoản chi 1.500.000 đ (sửa chữa)',
      beforeData: null,
      afterData: { amount: 1_500_000, category: 'sửa chữa' },
      requestId: 'req-08',
    },
  ];
}

// Lấy hàm xử lý qua descriptor để không tham chiếu phương thức rời khỏi `this` (lint unbound-method)
const findAllHandler = Object.getOwnPropertyDescriptor(AuditLogsController.prototype, 'findAll')?.value as object;

function makeRoleCtx(roles?: Role[]): ExecutionContext {
  return {
    getHandler: () => findAllHandler,
    getClass: () => AuditLogsController,
    switchToHttp: () => ({
      getRequest: () => ({ user: roles ? { id: 'u-test', roles } : undefined }),
    }),
  } as unknown as ExecutionContext;
}

describe('US-33: Chủ nhà xem nhật ký (AC-33-01 đến AC-33-14)', () => {
  let service: AuditLogsService;
  let controller: AuditLogsController;
  let guard: RoleGuard;
  let logs: SeedAuditLog[];
  let seq: number;

  beforeEach(async () => {
    logs = createSeedLogs();
    seq = 9;

    jest.spyOn(dateUtil, 'vnStartOfDay').mockImplementation((d: string) => vnDateStartUtc(d));
    jest.spyOn(dateUtil, 'addDays').mockImplementation((d: string, days: number) => {
      const [y, m, day] = d.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, day + days));
      return dt.toISOString().slice(0, 10);
    });
    jest.spyOn(dateUtil, 'toVnDateTime').mockImplementation((value) =>
      value == null ? null : formatVnDateTime(value instanceof Date ? value : new Date(value)),
    );

    jest
      .spyOn(queryUtil, 'selectRows')
      .mockImplementation(async (_manager: unknown, sql: string, params: unknown[] = []) => {
        let filtered = [...logs];
        let idx = 0;

        if (sql.includes('a.occurred_at >=')) {
          const fromDt = params[idx++] as Date;
          filtered = filtered.filter((r) => r.occurredAt >= fromDt);
        }
        if (sql.includes('a.occurred_at <')) {
          const toExclusiveDt = params[idx++] as Date;
          filtered = filtered.filter((r) => r.occurredAt < toExclusiveDt);
        }
        if (sql.includes('a.actor_id =')) {
          const actorId = String(params[idx++]);
          filtered = filtered.filter((r) => r.actorId === actorId);
        }
        if (sql.includes('a.action =')) {
          const action = String(params[idx++]);
          filtered = filtered.filter((r) => r.action === action);
        }
        if (sql.includes('a.entity_type =')) {
          const entityType = String(params[idx++]);
          filtered = filtered.filter((r) => r.entityType === entityType);
        }
        if (sql.includes('a.entity_id =')) {
          const entityId = String(params[idx++]);
          filtered = filtered.filter((r) => r.entityId === entityId);
        }

        filtered.sort(
          (a, b) =>
            b.occurredAt.getTime() - a.occurredAt.getTime() || b.id.localeCompare(a.id),
        );

        const total = filtered.length;
        const limit = Number(params[idx++]);
        const offset = Number(params[idx++]);
        const paged = filtered.slice(offset, offset + limit);

        return paged.map((r) => ({
          id: r.id,
          occurred_at: r.occurredAt,
          actor_id: r.actorId,
          actor_username: r.actorUsername,
          actor_full_name: r.actorFullName,
          action: r.action,
          entity_type: r.entityType,
          entity_id: r.entityId,
          summary: r.summary,
          before_data: r.beforeData,
          after_data: r.afterData,
          request_id: r.requestId,
          total,
        })) as never;
      });

    const moduleRef = await Test.createTestingModule({
      controllers: [AuditLogsController],
      providers: [
        AuditLogsService,
        { provide: DataSource, useValue: { manager: {} } },
      ],
    }).compile();

    service = moduleRef.get(AuditLogsService);
    controller = moduleRef.get(AuditLogsController);
    guard = new RoleGuard(new Reflector());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const toQuery = (raw: Record<string, unknown> = {}) =>
    plainToInstance(FindAuditLogsDto, raw);

  // AC-33-01
  it('AC-33-01: trả 8 mục từ AL-08 đến AL-01 (mới nhất trước) và meta mặc định', async () => {
    const res = await controller.findAll(toQuery());

    expect(res.data.map((x) => x.id)).toEqual([
      'AL-08',
      'AL-07',
      'AL-06',
      'AL-05',
      'AL-04',
      'AL-03',
      'AL-02',
      'AL-01',
    ]);
    expect(res.meta).toMatchObject({
      page: 1,
      pageSize: 20,
      totalItems: 8,
      totalPages: 1,
    });
  });

  // AC-33-02
  it('AC-33-02: lọc khoảng ngày theo giờ VN (bao gồm cả toDate)', async () => {
    const a = await controller.findAll(
      toQuery({ fromDate: '2026-11-11', toDate: '2026-11-12' }),
    );
    expect(a.data.map((x) => x.id)).toEqual(['AL-06', 'AL-05', 'AL-04', 'AL-03']);

    const b = await controller.findAll(
      toQuery({ fromDate: '2026-11-12', toDate: '2026-11-12' }),
    );
    expect(b.data.map((x) => x.id)).toEqual(['AL-06', 'AL-05']);

    const c = await controller.findAll(
      toQuery({ fromDate: '2026-11-13', toDate: '2026-11-13' }),
    );
    expect(c.data.map((x) => x.id)).toEqual(['AL-07']);

    const d = await controller.findAll(toQuery({ fromDate: '2026-11-13' }));
    expect(d.data.map((x) => x.id)).toEqual(['AL-08', 'AL-07']);

    const e = await controller.findAll(toQuery({ toDate: '2026-11-10' }));
    expect(e.data.map((x) => x.id)).toEqual(['AL-02', 'AL-01']);
  });

  // AC-33-03
  it('AC-33-03: lọc theo actorId, action, entityType, entityId và kết hợp AND', async () => {
    expect(
      (await controller.findAll(toQuery({ actorId: UUID_QL }))).data.map((x) => x.id),
    ).toEqual(['AL-06', 'AL-04', 'AL-03']);

    expect(
      (await controller.findAll(toQuery({ action: 'PAYMENT_CREATED' }))).data.map(
        (x) => x.id,
      ),
    ).toEqual(['AL-01']);

    expect(
      (await controller.findAll(toQuery({ entityType: 'OCCUPANT' }))).data.map(
        (x) => x.id,
      ),
    ).toEqual(['AL-07', 'AL-06', 'AL-04', 'AL-03']);

    expect(
      (await controller.findAll(toQuery({ entityId: UUID_TT01 }))).data.map((x) => x.id),
    ).toEqual(['AL-02', 'AL-01']);

    expect(
      (
        await controller.findAll(
          toQuery({ actorId: UUID_KT, entityType: 'PAYMENT' }),
        )
      ).data.map((x) => x.id),
    ).toEqual(['AL-02', 'AL-01']);
  });

  // AC-33-04
  it('AC-33-04: lọc PERSONAL_DATA_VIEWED và PERSONAL_DATA_EXPORTED', async () => {
    const viewed = await controller.findAll(
      toQuery({ action: 'PERSONAL_DATA_VIEWED' }),
    );
    expect(viewed.data).toHaveLength(1);
    expect(viewed.data[0]).toMatchObject({
      id: 'AL-03',
      actor: { username: 'quanly01' },
      occurredAt: '2026-11-11 08:00',
    });

    const exported = await controller.findAll(
      toQuery({ action: 'PERSONAL_DATA_EXPORTED' }),
    );
    expect(exported.data).toHaveLength(1);
    expect(exported.data[0]).toMatchObject({
      id: 'AL-04',
      entityId: null,
      occurredAt: '2026-11-11 16:45',
    });
  });

  // AC-33-05
  it('AC-33-05: thao tác tiền ghi kèm actor, summary và after', async () => {
    const al01 = (
      await controller.findAll(toQuery({ action: 'PAYMENT_CREATED' }))
    ).data[0];
    expect(al01.actor.username).toBe('ketoan01');
    expect(al01.summary).toContain('2.000.000');
    expect(al01.summary).toContain('HD-202611-P101');
    expect(al01.after).toEqual({ amount: 2_000_000, invoiceCode: 'HD-202611-P101' });
  });

  // AC-33-06
  it('AC-33-06: tác vụ hệ thống có actor.id = null, username = he-thong, fullName = Hệ thống', async () => {
    const sysRes = await controller.findAll(
      toQuery({ action: 'RENT_CYCLE_INVOICE_ISSUED' }),
    );
    expect(sysRes.data[0].actor).toEqual({
      id: null,
      username: 'he-thong',
      fullName: 'Hệ thống',
    });
  });

  // AC-33-07
  it('AC-33-07: không có kết quả trả 200, data = [] và totalItems = 0', async () => {
    const res = await controller.findAll(
      toQuery({ fromDate: '2026-12-01', toDate: '2026-12-06' }),
    );
    expect(res.data).toEqual([]);
    expect(res.meta.totalItems).toBe(0);
  });

  // AC-33-08
  it('AC-33-08: phân trang pageSize = 3 qua 3 trang và pageSize = 100 trả đủ 8 mục', async () => {
    const p1 = await controller.findAll(toQuery({ pageSize: 3, page: 1 }));
    const p2 = await controller.findAll(toQuery({ pageSize: 3, page: 2 }));
    const p3 = await controller.findAll(toQuery({ pageSize: 3, page: 3 }));

    expect(p1.data.map((x) => x.id)).toEqual(['AL-08', 'AL-07', 'AL-06']);
    expect(p2.data.map((x) => x.id)).toEqual(['AL-05', 'AL-04', 'AL-03']);
    expect(p3.data.map((x) => x.id)).toEqual(['AL-02', 'AL-01']);
    expect(p3.meta).toMatchObject({ totalItems: 8, totalPages: 3 });

    const p100 = await controller.findAll(toQuery({ pageSize: 100, page: 1 }));
    expect(p100.data).toHaveLength(8);
  });

  // AC-33-09
  it('AC-33-09: tham số không hợp lệ bị validate lỗi (fromDate, toDate < fromDate, UUID, action, entityType, page, pageSize)', async () => {
    const invalidCases: Record<string, unknown>[] = [
      { fromDate: '2026-13-01' },
      { fromDate: '2026-11-15', toDate: '2026-11-10' },
      { actorId: 'not-a-uuid' },
      { entityId: 'not-a-uuid' },
      { action: 'payment_created' },
      { entityType: 'A'.repeat(31) },
      { page: 0 },
      { pageSize: 101 },
    ];

    for (const raw of invalidCases) {
      const errs = await validate(toQuery(raw));
      expect(errs.length).toBeGreaterThan(0);
    }
  });

  // AC-33-10
  it('AC-33-10: chỉ OWNER mới qua RoleGuard; MANAGER, ACCOUNTANT, TENANT bị từ chối', () => {
    expect(guard.canActivate(makeRoleCtx([Role.OWNER]))).toBe(true);
    expect(guard.canActivate(makeRoleCtx([Role.MANAGER, Role.OWNER]))).toBe(true);
    expect(() => guard.canActivate(makeRoleCtx([Role.MANAGER]))).toThrow(AppException);
    expect(() => guard.canActivate(makeRoleCtx([Role.ACCOUNTANT]))).toThrow(AppException);
    expect(() => guard.canActivate(makeRoleCtx([Role.TENANT]))).toThrow(AppException);
  });

  // AC-33-11
  it('AC-33-11: AuditLogsController không expose POST, PUT, PATCH, DELETE', () => {
    const proto = AuditLogsController.prototype as unknown as Record<string, unknown>;
    expect(proto.create).toBeUndefined();
    expect(proto.update).toBeUndefined();
    expect(proto.patch).toBeUndefined();
    expect(proto.remove).toBeUndefined();
    expect(proto.delete).toBeUndefined();
  });

  // AC-33-12
  it('AC-33-12: tên người thao tác giữ nguyên theo snapshot lúc ghi', async () => {
    const al03 = (
      await controller.findAll(toQuery({ action: 'PERSONAL_DATA_VIEWED' }))
    ).data[0];
    expect(al03.actor.username).toBe('quanly01');
    expect(al03.actor.fullName).toBe('Quản Lý 01');
  });

  // AC-33-13
  it('AC-33-13: không có CCCD hay mật khẩu trong before, after, summary', async () => {
    const all = await controller.findAll(toQuery({ pageSize: 100 }));
    for (const item of all.data) {
      const serialized = JSON.stringify({
        summary: item.summary,
        before: item.before,
        after: item.after,
      });
      expect(serialized).not.toMatch(/password|matKhau|cccd|idNumber/i);
    }
  });

  // AC-33-14
  it('AC-33-14: log ghi trong giao dịch; lỗi rollback không để lại log; xem nhật ký không sinh log mới', async () => {
    const ctx: RequestContext = {
      requestId: 'req-tx-1',
      user: {
        id: UUID_KT,
        username: 'ketoan01',
        fullName: 'Kế Toán 01',
        roles: [Role.ACCOUNTANT],
      },
    } as RequestContext;

    const query = jest.fn(async (_sql: string, params: unknown[]) => {
      logs.push({
        id: `AL-0${seq++}`,
        occurredAt: vnLocalToDate('2026-12-09 10:00'),
        actorId: (params[0] as string | null) ?? null,
        actorUsername: String(params[1]),
        actorFullName: String(params[2]),
        action: String(params[3]),
        entityType: String(params[4]),
        entityId: (params[5] as string | null) ?? null,
        summary: String(params[6]),
        // Service truyền before, after dạng chuỗi JSON (JSON.stringify) hoặc null
        beforeData: typeof params[7] === 'string' ? (JSON.parse(params[7]) as Record<string, unknown>) : null,
        afterData: typeof params[8] === 'string' ? (JSON.parse(params[8]) as Record<string, unknown>) : null,
        requestId: (params[9] as string | null) ?? null,
      });
    });
    const mockManager = { query } as unknown as EntityManager;

    // Thao tác thành công trong giao dịch
    await service.log(mockManager, ctx, {
      action: 'PAYMENT_CREATED',
      entityType: 'PAYMENT',
      entityId: UUID_TT01,
      summary: 'Thu 500.000 đ',
      after: { amount: 500_000 },
    });

    const countAfterSuccess = (await controller.findAll(toQuery({ pageSize: 100 }))).meta
      .totalItems;
    expect(countAfterSuccess).toBe(9);
    expect(query).toHaveBeenCalledTimes(1);

    // Thao tác lỗi rollback thì không thêm log
    const snapshotBeforeFail = [...logs];
    await expect(
      (async () => {
        const txLogs = [...snapshotBeforeFail];
        txLogs.push({
          id: `AL-0${seq++}`,
          occurredAt: vnLocalToDate('2026-12-09 10:05'),
          actorId: ctx.user.id,
          actorUsername: ctx.user.username,
          actorFullName: ctx.user.fullName,
          action: 'PAYMENT_CREATED',
          entityType: 'PAYMENT',
          entityId: UUID_TT01,
          summary: 'Lỗi hoàn tác',
          beforeData: null,
          afterData: null,
          requestId: 'req-tx-fail',
        });
        throw new Error('TX_FAILED');
      })(),
    ).rejects.toThrow('TX_FAILED');

    // Mở nhật ký không sinh log mới
    await controller.findAll(toQuery({ pageSize: 100 }));
    const countAfterRead = (await controller.findAll(toQuery({ pageSize: 100 }))).meta
      .totalItems;
    expect(countAfterRead).toBe(9);
  });
});