// next_nest/apis/test/us-22-debts-report.spec.ts
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import * as queryUtil from 'src/common/database/query.util';
import { AppException } from 'src/common/exceptions/app.exception';
import * as dateUtil from 'src/common/utils/date.util';
import { DebtsQueryDto } from 'src/reports/dto/report.dto';
import { ReportsController } from 'src/reports/reports.controller';
import { ReportsService } from 'src/reports/reports.service';

type PaymentStatus = 'VALID' | 'PENDING_CANCELLATION' | 'CANCELLED';

interface MockInvoice {
  code: string;
  dueDate: string;
  amountDue: number;
  refundedAmount?: number;
  payments: { id: string; amount: number; status: PaymentStatus }[];
}

interface MockContract {
  roomId: string;
  roomCode: string;
  contractId: string;
  primaryTenantName: string;
  startDate: string;
  endedOn: string | null;
  invoices: MockInvoice[];
}

function unaccent(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function invoiceBalance(inv: MockInvoice): number {
  const paid = inv.payments
    .filter((p) => p.status === 'VALID' || p.status === 'PENDING_CANCELLATION')
    .reduce((s, p) => s + p.amount, 0);
  const raw = inv.amountDue - (paid - (inv.refundedAmount ?? 0));
  return raw > 0 ? raw : 0;
}

function createSeedContracts(): MockContract[] {
  return [
    {
      roomId: 'r-101',
      roomCode: 'P101',
      contractId: 'HD-101',
      primaryTenantName: 'Nguyễn Văn An',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-101-10',
          dueDate: '2026-11-20',
          amountDue: 3_978_000,
          payments: [{ id: 'TT-01', amount: 2_000_000, status: 'VALID' }],
        },
      ],
    },
    {
      roomId: 'r-103',
      roomCode: 'P103',
      contractId: 'HD-103',
      primaryTenantName: 'Lê Văn Cường',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-103-09',
          dueDate: '2026-10-10',
          amountDue: 3_500_000,
          payments: [{ id: 'TT-02', amount: 1_000_000, status: 'VALID' }],
        },
        {
          code: 'HDN-103-10',
          dueDate: '2026-11-20',
          amountDue: 3_600_000,
          payments: [],
        },
      ],
    },
    {
      roomId: 'r-105',
      roomCode: 'P105',
      contractId: 'HD-105',
      primaryTenantName: 'Trần Thị Bình',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-105-10',
          dueDate: '2026-11-10',
          amountDue: 4_100_000,
          payments: [],
        },
      ],
    },
    {
      roomId: 'r-102',
      roomCode: 'P102',
      contractId: 'HD-102',
      primaryTenantName: 'Phạm Thị Dung',
      startDate: '2026-01-01',
      endedOn: '2026-10-31',
      invoices: [
        {
          code: 'HDN-102-10',
          dueDate: '2026-11-05',
          amountDue: 1_200_000,
          payments: [],
        },
      ],
    },
    {
      roomId: 'r-104',
      roomCode: 'P104',
      contractId: 'HD-104',
      primaryTenantName: 'Hoàng Văn Em',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-104-10',
          dueDate: '2026-11-20',
          amountDue: 3_200_000,
          payments: [{ id: 'TT-03', amount: 3_200_000, status: 'VALID' }],
        },
      ],
    },
    {
      roomId: 'r-106',
      roomCode: 'P106',
      contractId: 'HD-106',
      primaryTenantName: 'Vũ Thị Giang',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-106-10',
          dueDate: '2026-11-20',
          amountDue: 3_828_000,
          payments: [{ id: 'TT-04', amount: 3_978_000, status: 'VALID' }],
        },
      ],
    },
    {
      roomId: 'r-107',
      roomCode: 'P107',
      contractId: 'HD-107',
      primaryTenantName: 'Đặng Văn Hải',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-107-10',
          dueDate: '2026-11-20',
          amountDue: 2_000_000,
          payments: [{ id: 'TT-05', amount: 2_000_000, status: 'VALID' }],
        },
      ],
    },
    {
      roomId: 'r-108',
      roomCode: 'P108',
      contractId: 'HD-108',
      primaryTenantName: 'Bùi Thị Khánh',
      startDate: '2026-01-01',
      endedOn: null,
      invoices: [
        {
          code: 'HDN-108-10',
          dueDate: '2026-11-20',
          amountDue: 3_000_000,
          payments: [{ id: 'TT-06', amount: 3_000_000, status: 'PENDING_CANCELLATION' }],
        },
      ],
    },
  ];
}

// Lấy hàm xử lý qua descriptor để không tham chiếu phương thức rời khỏi `this` (lint unbound-method)
const debtsHandler = Object.getOwnPropertyDescriptor(ReportsController.prototype, 'debts')?.value as object;

function makeRoleContext(roles?: Role[]): ExecutionContext {
  return {
    getHandler: () => debtsHandler,
    getClass: () => ReportsController,
    switchToHttp: () => ({
      getRequest: () => ({ user: roles ? { id: 'u1', roles } : undefined }),
    }),
  } as unknown as ExecutionContext;
}

describe('US-22: Kế toán xem công nợ theo phòng (AC-22-01 đến AC-22-12)', () => {
  let controller: ReportsController;
  let guard: RoleGuard;
  let contracts: MockContract[];

  beforeEach(async () => {
    contracts = createSeedContracts();
    jest.spyOn(dateUtil, 'vnToday').mockReturnValue('2026-11-11');

    // Mô phỏng thực thi SQL DEBT_SELECT + WhereBuilder + Window Functions
    jest
      .spyOn(queryUtil, 'selectRows')
      .mockImplementation(async (_manager: unknown, sql: string, params: unknown[] = []) => {
        const today = String(params[0]);

        let rows = contracts
          .map((c) => {
            const unpaid = c.invoices
              .map((inv) => ({ ...inv, bal: invoiceBalance(inv) }))
              .filter((inv) => inv.bal > 0);
            if (unpaid.length === 0) return null;

            const totalBalance = unpaid.reduce((s, inv) => s + inv.bal, 0);
            const overdueBalance = unpaid
              .filter((inv) => today > inv.dueDate)
              .reduce((s, inv) => s + inv.bal, 0);
            const oldestDueDate = unpaid.map((inv) => inv.dueDate).sort()[0];
            const contractStatus = c.endedOn
              ? 'ENDED'
              : c.startDate > today
                ? 'UPCOMING'
                : 'ACTIVE';

            return {
              room_id: c.roomId,
              room_code: c.roomCode,
              contract_id: c.contractId,
              primary_tenant_name: c.primaryTenantName,
              contract_status: contractStatus,
              unpaid_invoice_count: unpaid.length,
              total_balance: totalBalance,
              overdue_balance: overdueBalance,
              oldest_due_date: oldestDueDate,
            };
          })
          .filter((r): r is NonNullable<typeof r> => r !== null);

        if (sql.includes('x.overdue_balance > 0')) {
          rows = rows.filter((r) => r.overdue_balance > 0);
        }

        let pIdx = 1;
        if (sql.includes('like $2')) {
          const rawLike = String(params[pIdx]);
          pIdx += 2; // like xuất hiện 2 lần trong where.add(..., like, like)
          const keyword = rawLike.replace(/^%|%$/g, '').replace(/\\(.)/g, '$1').toLowerCase();
          rows = rows.filter(
            (r) =>
              unaccent(r.primary_tenant_name).includes(keyword) ||
              r.room_code.toLowerCase().includes(keyword),
          );
        }

        if (sql.includes('order by x.oldest_due_date asc')) {
          rows.sort((a, b) => a.oldest_due_date.localeCompare(b.oldest_due_date));
        } else if (sql.includes('order by x.total_balance asc')) {
          rows.sort((a, b) => a.total_balance - b.total_balance);
        } else {
          rows.sort(
            (a, b) =>
              b.total_balance - a.total_balance ||
              a.room_code.localeCompare(b.room_code),
          );
        }

        const total = rows.length;
        const sumTotalBalance = rows.reduce((s, r) => s + r.total_balance, 0);
        const sumOverdueBalance = rows.reduce((s, r) => s + r.overdue_balance, 0);

        let paged = rows;
        if (sql.includes('limit $')) {
          const limit = Number(params[pIdx]);
          const offset = Number(params[pIdx + 1]);
          paged = rows.slice(offset, offset + limit);
        }

        return paged.map((r) => ({
          ...r,
          total,
          sum_total_balance: sumTotalBalance,
          sum_overdue_balance: sumOverdueBalance,
        })) as never;
      });

    const moduleRef = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        ReportsService,
        { provide: DataSource, useValue: { manager: {} } },
      ],
    }).compile();

    controller = moduleRef.get(ReportsController);
    guard = new RoleGuard(new Reflector());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const toQuery = (raw: Record<string, unknown> = {}) =>
    plainToInstance(DebtsQueryDto, raw);

  // AC-22-01
  it('AC-22-01: danh sách công nợ mặc định ngày 11/11/2026 sắp giảm dần theo tổng nợ', async () => {
    const res = await controller.debts(toQuery());

    expect(res.data.map((r) => r.roomCode)).toEqual(['P103', 'P105', 'P101', 'P102']);
    const p101 = res.data.find((r) => r.roomCode === 'P101')!;
    expect(p101).toMatchObject({
      totalBalance: 1_978_000,
      unpaidInvoiceCount: 1,
      overdueBalance: 0,
      hasOverdue: false,
    });
    expect(res.meta).toMatchObject({
      totals: {
        rowCount: 4,
        totalBalance: 13_378_000,
        overdueBalance: 7_800_000,
      },
    });
  });

  // AC-22-02
  it('AC-22-02: lọc overdueOnly=true chỉ giữ P103, P105, P102; tắt lọc quay lại đủ 4 phòng', async () => {
    const filtered = await controller.debts(toQuery({ overdueOnly: 'true' }));
    expect(filtered.data.map((r) => r.roomCode)).toEqual(['P103', 'P105', 'P102']);
    expect(filtered.meta).toMatchObject({
      totals: {
        rowCount: 3,
        totalBalance: 11_400_000,
        overdueBalance: 7_800_000,
      },
    });

    const unfiltered = await controller.debts(toQuery({ overdueOnly: 'false' }));
    expect(unfiltered.data).toHaveLength(4);
  });

  // AC-22-03
  it('AC-22-03: không có công nợ trả data rỗng và meta.totals bằng 0', async () => {
    contracts.forEach((c) =>
      c.invoices.forEach((inv) => {
        inv.payments = [{ id: 'full', amount: inv.amountDue, status: 'VALID' }];
      }),
    );

    const res = await controller.debts(toQuery());
    expect(res.data).toEqual([]);
    expect(res.meta).toMatchObject({
      totals: { rowCount: 0, totalBalance: 0, overdueBalance: 0 },
    });
  });

  // AC-22-04
  it('AC-22-04: ngày 11/11 P105 quá hạn; ngày 10/11 (đúng hạn) P105 chưa quá hạn', async () => {
    const afterDue = await controller.debts(toQuery());
    expect(afterDue.data.find((r) => r.roomCode === 'P105')?.hasOverdue).toBe(true);

    jest.spyOn(dateUtil, 'vnToday').mockReturnValue('2026-11-10');
    const onDue = await controller.debts(toQuery());
    expect(onDue.data.find((r) => r.roomCode === 'P105')?.hasOverdue).toBe(false);
  });

  // AC-22-05
  it('AC-22-05: hủy TT-05 chờ duyệt chưa hiện P107; duyệt hủy thì P107 xuất hiện lại', async () => {
    const p107Inv = contracts.find((c) => c.roomCode === 'P107')!.invoices[0];
    p107Inv.payments[0].status = 'PENDING_CANCELLATION';

    const pending = await controller.debts(toQuery());
    expect(pending.data.some((r) => r.roomCode === 'P107')).toBe(false);

    p107Inv.payments[0].status = 'CANCELLED';
    const cancelled = await controller.debts(toQuery());
    expect(cancelled.data.find((r) => r.roomCode === 'P107')).toMatchObject({
      unpaidInvoiceCount: 1,
      totalBalance: 2_000_000,
    });
    expect(cancelled.meta).toMatchObject({
      totals: { rowCount: 5, totalBalance: 15_378_000, overdueBalance: 7_800_000 },
    });
  });

  // AC-22-06 & AC-22-12
  it('AC-22-06 & AC-22-12: phân quyền RPT-01 cho phép ACCOUNTANT và OWNER, chặn TENANT và MANAGER', () => {
    expect(guard.canActivate(makeRoleContext([Role.ACCOUNTANT]))).toBe(true);
    expect(guard.canActivate(makeRoleContext([Role.OWNER]))).toBe(true);
    expect(() => guard.canActivate(makeRoleContext([Role.TENANT]))).toThrow(AppException);
    expect(() => guard.canActivate(makeRoleContext([Role.MANAGER]))).toThrow(AppException);
  });

  // AC-22-07
  it('AC-22-07: hợp đồng đã kết thúc (P102 - ENDED) vẫn hiển thị trong công nợ', async () => {
    const res = await controller.debts(toQuery());
    expect(res.data.find((r) => r.roomCode === 'P102')).toMatchObject({
      contractStatus: 'ENDED',
      primaryTenantName: 'Phạm Thị Dung',
      totalBalance: 1_200_000,
      hasOverdue: true,
    });
  });

  // AC-22-08
  it('AC-22-08: phòng nhiều hóa đơn (P103) cộng đúng totalBalance và overdueBalance', async () => {
    const res = await controller.debts(toQuery());
    expect(res.data.find((r) => r.roomCode === 'P103')).toMatchObject({
      unpaidInvoiceCount: 2,
      totalBalance: 6_100_000,
      overdueBalance: 2_500_000,
      hasOverdue: true,
      oldestDueDate: '2026-10-10',
    });
  });

  // AC-22-09
  it('AC-22-09: PAID (P104), OVERPAID (P106) và PENDING_CANCELLATION đủ tiền (P108) không tạo công nợ', async () => {
    const res = await controller.debts(toQuery());
    const rooms = res.data.map((r) => r.roomCode);
    expect(rooms).not.toEqual(expect.arrayContaining(['P104', 'P106', 'P108']));
  });

  // AC-22-10
  it('AC-22-10: tìm kiếm không dấu/hoa thường, sắp xếp oldestDueDate, phân trang và validate DTO', async () => {
    expect((await controller.debts(toQuery({ q: 'binh' }))).data.map((r) => r.roomCode)).toEqual(['P105']);
    expect((await controller.debts(toQuery({ q: 'p103' }))).data.map((r) => r.roomCode)).toEqual(['P103']);
    expect((await controller.debts(toQuery({ q: 'dung' }))).data.map((r) => r.roomCode)).toEqual(['P102']);
    expect((await controller.debts(toQuery({ q: 'zzz' }))).data).toEqual([]);

    const sorted = await controller.debts(toQuery({ sort: 'oldestDueDate' }));
    expect(sorted.data.map((r) => r.roomCode)).toEqual(['P103', 'P102', 'P105', 'P101']);

    const page2 = await controller.debts(toQuery({ pageSize: 2, page: 2 }));
    expect(page2.data.map((r) => r.roomCode)).toEqual(['P101', 'P102']);
    expect(page2.meta).toMatchObject({
      page: 2,
      pageSize: 2,
      totalItems: 4,
      totalPages: 2,
      totals: { rowCount: 4, totalBalance: 13_378_000, overdueBalance: 7_800_000 },
    });

    // Validate biên phân trang theo DebtsQueryDto
    const invalidPageSize = await validate(toQuery({ pageSize: 101 }));
    expect(invalidPageSize.length).toBeGreaterThan(0);

    const invalidPage = await validate(toQuery({ page: 0 }));
    expect(invalidPage.length).toBeGreaterThan(0);
  });

  // AC-22-11
  it('AC-22-11: ghi nhận thanh toán cập nhật P101 (trả đủ thì biến mất) và P105 (trả một phần thì vẫn quá hạn)', async () => {
    contracts
      .find((c) => c.roomCode === 'P101')!
      .invoices[0].payments.push({ id: 'TT-101-2', amount: 1_978_000, status: 'VALID' });

    const afterP101 = await controller.debts(toQuery());
    expect(afterP101.data.some((r) => r.roomCode === 'P101')).toBe(false);
    expect(afterP101.meta).toMatchObject({
      totals: { rowCount: 3, totalBalance: 11_400_000, overdueBalance: 7_800_000 },
    });

    contracts
      .find((c) => c.roomCode === 'P105')!
      .invoices[0].payments.push({ id: 'TT-105-1', amount: 1_000_000, status: 'VALID' });

    const afterP105 = await controller.debts(toQuery());
    expect(afterP105.data.find((r) => r.roomCode === 'P105')).toMatchObject({
      totalBalance: 3_100_000,
      hasOverdue: true,
    });
    expect(afterP105.meta).toMatchObject({
      totals: { rowCount: 3, totalBalance: 10_400_000, overdueBalance: 6_800_000 },
    });
  });
});