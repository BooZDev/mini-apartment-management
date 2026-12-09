import type { DataSource } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import { ChargeTypesService } from 'src/charge-types/charge-types.service';
import { CalculationMethod } from 'src/charge-types/enums/calculation-method.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { MeterType } from 'src/contracts/enums/contract.enum';
import { UserStatus } from 'src/users/enums/user-status.enum';

describe('US-13 ChargeTypesService', () => {
  const ctx: RequestContext = {
    requestId: 'trace',
    user: {
      id: 'owner',
      username: 'owner',
      fullName: 'Owner',
      roles: [Role.OWNER],
      status: UserStatus.ACTIVE,
      mustChangePassword: false,
      tenant: null,
      sessionId: 'session',
    },
  };
  const repository = {
    findOneByOrFail: jest.fn(),
    update: jest.fn(),
    findOneBy: jest.fn(),
    countBy: jest.fn(),
    delete: jest.fn(),
  };
  const manager = { query: jest.fn(), getRepository: () => repository };
  const transaction = jest.fn(
    async (work: (tx: typeof manager) => Promise<unknown>) => work(manager),
  );
  const log = jest.fn();
  const service = new ChargeTypesService(
    { manager, transaction } as unknown as DataSource,
    { log } as unknown as AuditLogsService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('rejects a meter type for a fixed charge before opening a transaction', async () => {
    await expect(
      service.create(
        {
          name: 'Fixed fee',
          calculationMethod: CalculationMethod.PER_ROOM,
          meterType: MeterType.WATER,
          initialPrice: { unitPrice: 10_000, effectiveFrom: '2026-11-01' },
        },
        ctx,
      ),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ field: 'meterType' })],
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('protects the system rent charge from deactivation', async () => {
    manager.query.mockResolvedValueOnce([{}]);
    repository.findOneByOrFail.mockResolvedValueOnce({
      calculationMethod: CalculationMethod.CONTRACT_RENT,
      meterType: null,
    });
    await expect(
      service.update('rent', { isActive: false }, ctx),
    ).rejects.toMatchObject({ code: 'SYSTEM_CHARGE_TYPE' });
    expect(repository.update).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it('blocks a calculation change for a charge already on an invoice', async () => {
    manager.query.mockResolvedValueOnce([{}]).mockResolvedValueOnce([{}]);
    repository.findOneByOrFail.mockResolvedValueOnce({
      calculationMethod: CalculationMethod.PER_ROOM,
      meterType: null,
    });
    await expect(
      service.update(
        'charge',
        {
          calculationMethod: CalculationMethod.METER,
          meterType: MeterType.WATER,
        },
        ctx,
      ),
    ).rejects.toMatchObject({ code: 'CHARGE_TYPE_IN_USE' });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it.each([
    [true, 2],
    [false, 1],
  ])(
    'blocks deleting a price when used=%s and price count=%i',
    async (isUsed, count) => {
      manager.query.mockResolvedValueOnce([{}]);
      repository.findOneBy.mockResolvedValueOnce({ isUsed });
      repository.countBy.mockResolvedValueOnce(count);
      await expect(
        service.deletePrice('charge', 'price', ctx),
      ).rejects.toMatchObject({ code: 'PRICE_IN_USE' });
      expect(repository.delete).not.toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    },
  );

  it('deletes an unused price when another remains and records the audit', async () => {
    manager.query.mockResolvedValueOnce([{}]);
    repository.findOneBy.mockResolvedValueOnce({
      isUsed: false,
      unitPrice: 5000,
      effectiveFrom: '2026-11-01',
    });
    repository.countBy.mockResolvedValueOnce(2);
    await service.deletePrice('charge', 'price', ctx);
    expect(repository.delete).toHaveBeenCalledWith({ id: 'price' });
    expect(log).toHaveBeenCalledWith(
      manager,
      ctx,
      expect.objectContaining({ action: 'PRICE_DELETED', entityId: 'price' }),
    );
  });
});
