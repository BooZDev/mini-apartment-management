// next_nest/apis/test/us-28-export-excel.spec.ts
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { Role } from 'src/auth/enums/role.enum';
import { RoleGuard } from 'src/auth/guards/role/role.guard';
import { CurrentUser } from 'src/auth/types/current-user';
import { AppException } from 'src/common/exceptions/app.exception';
import * as dateUtil from 'src/common/utils/date.util';
import * as excelUtil from 'src/common/utils/excel.util';
import { ReportsController } from 'src/reports/reports.controller';
import { ReportsService } from 'src/reports/reports.service';

const makeUser = (roles: Role[]): CurrentUser =>
  ({
    id: 'u-test',
    username: 'tester',
    fullName: 'Tester',
    roles,
  }) as CurrentUser;

// Lấy hàm xử lý qua descriptor để không tham chiếu phương thức rời khỏi `this` (lint unbound-method)
const exportHandler = Object.getOwnPropertyDescriptor(ReportsController.prototype, 'export')?.value as object;

function makeRoleContext(roles?: Role[]): ExecutionContext {
  return {
    getHandler: () => exportHandler,
    getClass: () => ReportsController,
    switchToHttp: () => ({
      getRequest: () => ({ user: roles ? { id: 'u1', roles } : undefined }),
    }),
  } as unknown as ExecutionContext;
}

describe('US-28: Xuất báo cáo ra Excel (AC-28-01 đến AC-28-10)', () => {
  let service: ReportsService;
  let controller: ReportsController;
  let guard: RoleGuard;
  let workbookSpy: jest.SpyInstance;

  const owner = makeUser([Role.OWNER]);
  const accountant = makeUser([Role.ACCOUNTANT]);
  const manager = makeUser([Role.MANAGER]);

  const sampleDebts = [
    {
      roomId: 'r-103',
      roomCode: 'P103',
      contractId: 'HD-103',
      primaryTenantName: 'Lê Văn Cường',
      contractStatus: 'ACTIVE',
      unpaidInvoiceCount: 2,
      totalBalance: 6_100_000,
      overdueBalance: 2_500_000,
      hasOverdue: true,
      oldestDueDate: '2026-10-10',
    },
    {
      roomId: 'r-105',
      roomCode: 'P105',
      contractId: 'HD-105',
      primaryTenantName: 'Trần Thị Bình',
      contractStatus: 'ACTIVE',
      unpaidInvoiceCount: 1,
      totalBalance: 4_100_000,
      overdueBalance: 4_100_000,
      hasOverdue: true,
      oldestDueDate: '2026-11-10',
    },
    {
      roomId: 'r-101',
      roomCode: 'P101',
      contractId: 'HD-101',
      primaryTenantName: 'Nguyễn Văn An',
      contractStatus: 'ACTIVE',
      unpaidInvoiceCount: 1,
      totalBalance: 1_978_000,
      overdueBalance: 0,
      hasOverdue: false,
      oldestDueDate: '2026-11-20',
    },
    {
      roomId: 'r-102',
      roomCode: 'P102',
      contractId: 'HD-102',
      primaryTenantName: 'Phạm Thị Dung',
      contractStatus: 'ENDED',
      unpaidInvoiceCount: 1,
      totalBalance: 1_200_000,
      overdueBalance: 1_200_000,
      hasOverdue: true,
      oldestDueDate: '2026-11-05',
    },
  ];

  const sampleRevenue = [
    {
      month: '2026-10',
      totalCollected: 25_000_000,
      paymentCount: 2,
      cashAmount: 10_000_000,
      bankTransferAmount: 15_000_000,
      depositAmount: 0,
      cancelledAmount: 2_000_000,
      refundedAmount: 0,
      netCollected: 25_000_000,
    },
    {
      month: '2026-11',
      totalCollected: 23_000_000,
      paymentCount: 2,
      cashAmount: 0,
      bankTransferAmount: 20_000_000,
      depositAmount: 3_000_000,
      cancelledAmount: 0,
      refundedAmount: 1_000_000,
      netCollected: 22_000_000,
    },
  ];

  beforeEach(async () => {
    jest.spyOn(dateUtil, 'vnToday').mockReturnValue('2026-11-11');
    workbookSpy = jest
      .spyOn(excelUtil, 'buildWorkbook')
      .mockResolvedValue(Buffer.from('mock-xlsx-binary'));

    const moduleRef = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        ReportsService,
        { provide: DataSource, useValue: { manager: {} } },
      ],
    }).compile();

    service = moduleRef.get(ReportsService);
    controller = moduleRef.get(ReportsController);
    guard = new RoleGuard(new Reflector());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // AC-28-01
  it('AC-28-01: kế toán xuất công nợ trả về file bao-cao-debts-20261111.xlsx đủ 7 cột và 4 dòng', async () => {
    const debtsSpy = jest
      .spyOn(service, 'debts')
      .mockResolvedValue({ data: sampleDebts, meta: {} } as never);

    const file = await controller.export('debts', {}, accountant);

    expect(debtsSpy).toHaveBeenCalledWith(expect.any(Object), false);
    expect(file.getHeaders()).toMatchObject({
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="bao-cao-debts-20261111.xlsx"',
    });

    const [sheetName, columns, rows] = workbookSpy.mock.calls[0];
    expect(sheetName).toBe('Công nợ');
    expect(columns.map((c: { header: string }) => c.header)).toEqual([
      'Phòng',
      'Người đứng tên',
      'Trạng thái hợp đồng',
      'Số hóa đơn còn nợ',
      'Tổng còn nợ',
      'Nợ quá hạn',
      'Hạn sớm nhất',
    ]);
    expect(rows.map((r: { roomCode: string }) => r.roomCode)).toEqual([
      'P103',
      'P105',
      'P101',
      'P102',
    ]);
    expect(rows.reduce((s: number, r: { totalBalance: number }) => s + r.totalBalance, 0)).toBe(
      13_378_000,
    );
    expect(rows.reduce((s: number, r: { overdueBalance: number }) => s + r.overdueBalance, 0)).toBe(
      7_800_000,
    );
  });

  // AC-28-02
  it('AC-28-02: truyền đúng bộ lọc (overdueOnly, sort, q) và xuất không phân trang (paginate=false)', async () => {
    const debtsSpy = jest
      .spyOn(service, 'debts')
      .mockResolvedValue({ data: sampleDebts.slice(0, 3), meta: {} } as never);

    await controller.export(
      'debts',
      { overdueOnly: 'true', sort: '-overdueBalance', q: 'binh', page: '2', pageSize: '2' },
      accountant,
    );

    expect(debtsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        overdueOnly: true,
        sort: '-overdueBalance',
        q: 'binh',
        page: 2,
        pageSize: 2,
      }),
      false,
    );
  });

  // AC-28-03
  it('AC-28-03: chủ nhà xuất doanh thu đủ 9 cột và giữ nguyên số âm tháng 2026-12', async () => {
    jest.spyOn(service, 'revenue').mockResolvedValue(sampleRevenue as never);

    const file = await controller.export(
      'revenue',
      { fromMonth: '2026-10', toMonth: '2026-11' },
      owner,
    );

    expect(file.getHeaders().disposition).toBe('attachment; filename="bao-cao-revenue-20261111.xlsx"');
    const [sheetName, columns, rows] = workbookSpy.mock.calls[0];
    expect(sheetName).toBe('Doanh thu');
    expect(columns.map((c: { header: string }) => c.header)).toEqual([
      'Tháng',
      'Tổng thực thu',
      'Số lần nộp',
      'Tiền mặt',
      'Chuyển khoản',
      'Cấn trừ cọc',
      'Đã hủy (đối chiếu)',
      'Trả lại người thuê',
      'Doanh thu',
    ]);
    expect(rows).toHaveLength(2);

    // Trường hợp doanh thu âm (-2.500.000)
    jest.spyOn(service, 'revenue').mockResolvedValue([
      {
        month: '2026-12',
        totalCollected: 0,
        paymentCount: 0,
        cashAmount: 0,
        bankTransferAmount: 0,
        depositAmount: 0,
        cancelledAmount: 0,
        refundedAmount: 2_500_000,
        netCollected: -2_500_000,
      },
    ] as never);

    await controller.export(
      'revenue',
      { fromMonth: '2026-12', toMonth: '2026-12' },
      owner,
    );
    const [, decCols, decRows] = workbookSpy.mock.calls[1];
    const netCol = decCols.find((c: { header: string }) => c.header === 'Doanh thu');
    expect(netCol.value(decRows[0])).toBe(-2_500_000);
  });

  // AC-28-04
  it('AC-28-04: chủ nhà xuất profit (4 cột "Thu chi") và occupancy (3 cột "Hợp đồng sắp hết hạn")', async () => {
    jest.spyOn(service, 'profit').mockResolvedValue([
      { month: '2026-10', revenue: 25_000_000, expenses: 0, profit: 25_000_000, expensesByCategory: [] },
      { month: '2026-11', revenue: 22_000_000, expenses: 0, profit: 22_000_000, expensesByCategory: [] },
    ] as never);

    await controller.export('profit', { fromMonth: '2026-10', toMonth: '2026-11' }, owner);
    const [profitSheet, profitCols] = workbookSpy.mock.calls[0];
    expect(profitSheet).toBe('Thu chi');
    expect(profitCols.map((c: { header: string }) => c.header)).toEqual([
      'Tháng',
      'Doanh thu',
      'Chi phí',
      'Lợi nhuận',
    ]);

    const occupancySpy = jest.spyOn(service, 'occupancy').mockResolvedValue({
      totalRooms: 8,
      occupiedRooms: 6,
      vacantRooms: 2,
      maintenanceRooms: 0,
      occupancyRate: 0.75,
      occupantCount: 10,
      expiringContracts: [
        { contractId: 'HD-101', roomCode: 'P101', primaryTenantName: 'Nguyễn Văn An', endDate: '2026-11-30' },
        { contractId: 'HD-105', roomCode: 'P105', primaryTenantName: 'Trần Thị Bình', endDate: '2026-12-31' },
      ],
    } as never);

    await controller.export('occupancy', { expiringWithinDays: '60' }, owner);
    expect(occupancySpy).toHaveBeenCalledWith(expect.objectContaining({ expiringWithinDays: 60 }));
    const [occSheet, occCols, occRows] = workbookSpy.mock.calls[1];
    expect(occSheet).toBe('Hợp đồng sắp hết hạn');
    expect(occCols.map((c: { header: string }) => c.header)).toEqual([
      'Phòng',
      'Người đứng tên',
      'Ngày hết hạn',
    ]);
    expect(occRows).toHaveLength(2);
  });

  // AC-28-05
  it('AC-28-05: không có dữ liệu vẫn trả 200 và gọi buildWorkbook với mảng rỗng', async () => {
    jest.spyOn(service, 'debts').mockResolvedValue({ data: [], meta: {} } as never);

    const file = await controller.export('debts', {}, accountant);
    expect(file).toBeDefined();
    expect(workbookSpy).toHaveBeenCalledWith('Công nợ', expect.any(Array), []);
  });

  // AC-28-06
  it('AC-28-06: phân quyền theo từng loại báo cáo (KT chỉ debts, QL chỉ occupancy, CN cả 4)', async () => {
    jest.spyOn(service, 'debts').mockResolvedValue({ data: [], meta: {} } as never);
    jest.spyOn(service, 'revenue').mockResolvedValue([] as never);
    jest.spyOn(service, 'profit').mockResolvedValue([] as never);
    jest
      .spyOn(service, 'occupancy')
      .mockResolvedValue({ expiringContracts: [] } as never);

    // KT: chỉ debts
    await expect(controller.export('debts', {}, accountant)).resolves.toBeDefined();
    await expect(controller.export('revenue', {}, accountant)).rejects.toThrow(AppException);
    await expect(controller.export('profit', {}, accountant)).rejects.toThrow(AppException);
    await expect(controller.export('occupancy', {}, accountant)).rejects.toThrow(AppException);

    // QL: chỉ occupancy
    await expect(controller.export('occupancy', {}, manager)).resolves.toBeDefined();
    await expect(controller.export('debts', {}, manager)).rejects.toThrow(AppException);
    await expect(controller.export('revenue', {}, manager)).rejects.toThrow(AppException);
    await expect(controller.export('profit', {}, manager)).rejects.toThrow(AppException);

    // CN: cả 4
    await expect(controller.export('debts', {}, owner)).resolves.toBeDefined();
    await expect(
      controller.export('revenue', { fromMonth: '2026-10', toMonth: '2026-10' }, owner),
    ).resolves.toBeDefined();
    await expect(
      controller.export('profit', { fromMonth: '2026-10', toMonth: '2026-10' }, owner),
    ).resolves.toBeDefined();
    await expect(controller.export('occupancy', {}, owner)).resolves.toBeDefined();
  });

  // AC-28-07
  it('AC-28-07: RoleGuard lớp ngoài cho ACCOUNTANT/OWNER/MANAGER, chặn TENANT và ADMIN', () => {
    expect(guard.canActivate(makeRoleContext([Role.ACCOUNTANT]))).toBe(true);
    expect(guard.canActivate(makeRoleContext([Role.OWNER]))).toBe(true);
    expect(guard.canActivate(makeRoleContext([Role.MANAGER]))).toBe(true);
    expect(() => guard.canActivate(makeRoleContext([Role.TENANT]))).toThrow(AppException);
    expect(() => guard.canActivate(makeRoleContext([Role.SYSTEM_ADMIN]))).toThrow(AppException);
  });

  // AC-28-08
  it('AC-28-08: reportType không tồn tại hoặc sai chữ hoa (Debts) bị 404 RESOURCE_NOT_FOUND', async () => {
    await expect(controller.export('khong-co', {}, owner)).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
    await expect(controller.export('Debts', {}, owner)).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
    expect(workbookSpy).not.toHaveBeenCalled();
  });

  // AC-28-09
  it('AC-28-09: tham số sai hoặc tham số lạ bị 400 VALIDATION_ERROR và không tạo file', async () => {
    const invalidCalls: Array<[string, Record<string, unknown>, CurrentUser]> = [
      ['revenue', { fromMonth: '2026-10' }, owner],
      ['revenue', { fromMonth: '2026-13', toMonth: '2026-12' }, owner],
      ['revenue', { fromMonth: '2026-11', toMonth: '2026-10' }, owner],
      ['revenue', { fromMonth: '2026-01', toMonth: '2027-02' }, owner],
      ['occupancy', { expiringWithinDays: '366' }, owner],
      ['occupancy', { expiringWithinDays: '-1' }, owner],
      ['debts', { pageSize: '101' }, accountant],
      ['debts', { overdueOnly: 'abc' }, accountant],
      ['debts', { sort: 'invalidField' }, accountant],
      ['debts', { unknownParam: '123' }, accountant],
    ];

    for (const [type, query, user] of invalidCalls) {
      await expect(controller.export(type, query, user)).rejects.toThrow(AppException);
    }
    expect(workbookSpy).not.toHaveBeenCalled();
  });

  // AC-28-10
  it('AC-28-10: tên file lấy ngày theo giờ Việt Nam từ vnToday (bao-cao-debts-20261111.xlsx)', async () => {
    jest.spyOn(service, 'debts').mockResolvedValue({ data: [], meta: {} } as never);
    jest.spyOn(dateUtil, 'vnToday').mockReturnValue('2026-11-11');

    const file = await controller.export('debts', {}, accountant);
    expect(file.getHeaders()).toMatchObject({
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="bao-cao-debts-20261111.xlsx"',
    });
  });
});