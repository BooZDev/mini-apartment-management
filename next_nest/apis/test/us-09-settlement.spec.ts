import type { DataSource } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import type { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import type { RentCycleService } from 'src/billing/rent-cycle.service';
import type { ContractsService } from 'src/contracts/contracts.service';
import { MeterType } from 'src/contracts/enums/contract.enum';
import { SettlementService } from 'src/contracts/settlement.service';
import type { IdempotencyService } from 'src/idempotency/idempotency.service';
import type { NotificationsService } from 'src/notifications/notifications.service';

describe('US-09: xem trước thanh lý', () => {
  const today = '2026-11-10';
  const id = 'contract-p105';
  const contract = { startDate: '2026-10-01', endedOn: null, deposit: 3000000 };

  function setup(overrides = {}) {
    const findOneBy = jest.fn().mockResolvedValue({ ...contract, ...overrides });
    const manager = {
      getRepository: jest.fn().mockReturnValue({ findOneBy }),
      query: jest.fn().mockResolvedValue([{ other_outstanding: 1000000, deposit_applied: 0 }]),
    };
    const calculator = {
      contract: jest.fn().mockResolvedValue({ room_code: 'P105' }),
      settlementLines: jest.fn().mockResolvedValue({
        uncoveredFrom: '2026-11-01',
        uncoveredTo: today,
        lines: [{ description: 'Khoản thu khi thanh lý', amount: 3309466 }],
      }),
    };
    const rentCycles = { unusedPrepaidRent: jest.fn().mockResolvedValue(null) };
    const idempotency = { run: jest.fn() };
    const service = new SettlementService(
      { manager } as unknown as DataSource,
      calculator as unknown as BillingCalculatorService,
      {} as ContractsService,
      {} as AuditLogsService,
      {} as NotificationsService,
      idempotency as unknown as IdempotencyService,
      rentCycles as unknown as RentCycleService,
    );
    return { service, manager, calculator, rentCycles, idempotency };
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-11-10T04:00:00Z') });
  });
  afterEach(() => jest.useRealTimers());

  it.each([
    [undefined, 3000000, 0, 1309000],
    [false, 0, 3000000, 4309000],
  ])('tính số cọc và dư nợ theo applyDeposit = %s', async (applyDeposit, applied, refund, remainingDebt) => {
    const { service, manager, idempotency } = setup();

    await expect(service.preview(id, { endedOn: today, applyDeposit })).resolves.toMatchObject({
      subtotal: 3309466,
      roundingAmount: -466,
      totalAmount: 3309000,
      otherOutstanding: 1000000,
      deposit: { amount: 3000000, applied, refund },
      remainingDebt,
    });
    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(manager.query).toHaveBeenCalledWith(expect.stringMatching(/^select/), [id]);
    expect(idempotency.run).not.toHaveBeenCalled();
  });

  it('hủy trước ngày vào ở, không có khoản thu thì trả đủ cọc', async () => {
    const { service, manager, calculator } = setup({ startDate: '2026-12-20' });
    manager.query.mockResolvedValue([]);
    calculator.settlementLines.mockResolvedValue({ uncoveredFrom: null, uncoveredTo: null, lines: [] });

    await expect(service.preview(id, { endedOn: today })).resolves.toMatchObject({
      totalAmount: 0,
      deposit: { amount: 3000000, applied: 0, refund: 3000000 },
      remainingDebt: 0,
    });
    expect(calculator.settlementLines).toHaveBeenCalledWith(manager, expect.anything(), {
      endedOn: today, cancelledBeforeStart: true, finalReadings: [], extraCharges: [],
    });
  });

  it('từ chối chỉ số trả phòng khi hợp đồng chưa bắt đầu', async () => {
    const { service, calculator } = setup({ startDate: '2026-12-20' });
    await expect(service.preview(id, {
      endedOn: today, finalReadings: [{ meterType: MeterType.WATER, reading: 10 }],
    })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ field: 'finalReadings', code: 'INVALID_FORMAT' })],
    });
    expect(calculator.settlementLines).not.toHaveBeenCalled();
  });

  it('từ chối hạn thanh toán trước ngày kết thúc', async () => {
    const { service } = setup();
    await expect(service.preview(id, { endedOn: today, dueDate: '2026-11-09' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ field: 'dueDate', code: 'DUE_BEFORE_BILLING' })],
    });
  });

  it('từ chối hợp đồng đã kết thúc trước khi truy vấn công nợ', async () => {
    const { service, manager } = setup({ endedOn: '2026-11-09' });
    await expect(service.preview(id, { endedOn: today })).rejects.toMatchObject({ code: 'CONTRACT_ALREADY_ENDED' });
    expect(manager.query).not.toHaveBeenCalled();
  });
});
