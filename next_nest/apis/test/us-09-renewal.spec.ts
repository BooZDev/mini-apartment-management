import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import type { RentCycleService } from 'src/billing/rent-cycle.service';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { ContractsService } from 'src/contracts/contracts.service';
import { ContractRenewal } from 'src/entities/contract-renewal.entity';
import { Contract } from 'src/entities/contract.entity';
import type { IdempotencyService } from 'src/idempotency/idempotency.service';

describe('US-09: gia hạn hợp đồng', () => {
  const id = 'contract-p101';
  const endDate = '2026-11-30';
  const ctx = { user: { id: 'manager' }, requestId: 'renew-test' } as RequestContext;

  function setup() {
    const contractRepository = {
      findOneByOrFail: jest.fn().mockResolvedValue({ endDate, endedOn: null }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const renewalRepository = { insert: jest.fn().mockResolvedValue(undefined) };
    const manager = {
      query: jest.fn().mockResolvedValue([{}]),
      getRepository: jest.fn((entity: typeof Contract | typeof ContractRenewal) =>
        entity === Contract ? contractRepository : renewalRepository),
    } as unknown as EntityManager;
    const transaction = jest.fn((run: (tx: EntityManager) => Promise<unknown>) => run(manager));
    const audit = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new ContractsService(
      { transaction } as unknown as DataSource,
      audit as unknown as AuditLogsService,
      {} as IdempotencyService,
      {} as RentCycleService,
    );
    const readView = jest.spyOn(service, 'findView');
    return { service, manager, contractRepository, renewalRepository, audit, readView };
  }

  it('ghi phụ lục hiệu lực từ ngày kế tiếp và chỉ cập nhật ngày kết thúc hợp đồng', async () => {
    const { service, manager, contractRepository, renewalRepository, audit, readView } = setup();
    const newEndDate = '2027-11-30';
    const view = { id, endDate: newEndDate } as Awaited<ReturnType<ContractsService['findView']>>;
    readView.mockResolvedValue(view);

    await expect(service.renew(id, {
      signedOn: '2026-11-25', newEndDate, addendumNumber: 'PL-01', newMonthlyRent: 3200000,
    }, ctx)).resolves.toBe(view);
    expect(renewalRepository.insert).toHaveBeenCalledWith(expect.objectContaining({
      contractId: id, addendumNumber: 'PL-01', previousEndDate: endDate, newEndDate,
      effectiveFrom: '2026-12-01', monthlyRent: 3200000, rentCycleMonths: null, createdBy: 'manager',
    }));
    expect(contractRepository.update).toHaveBeenCalledWith({ id }, { endDate: newEndDate });
    expect(audit.log).toHaveBeenCalledWith(manager, ctx, expect.objectContaining({
      action: 'CONTRACT_RENEWED', entityId: id,
    }));
  });

  it.each(['2026-11-29', '2026-11-30'])('từ chối ngày kết thúc mới %s trước hoặc bằng ngày cũ', async (newEndDate) => {
    const { service, contractRepository, renewalRepository, audit } = setup();
    await expect(service.renew(id, { signedOn: '2026-11-25', newEndDate }, ctx)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ field: 'newEndDate', code: 'OUT_OF_RANGE' })],
    });
    expect(renewalRepository.insert).not.toHaveBeenCalled();
    expect(contractRepository.update).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });
});
