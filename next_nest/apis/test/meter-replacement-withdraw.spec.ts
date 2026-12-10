import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { MeterType } from 'src/contracts/enums/contract.enum';
import type { MeterReplacementRow } from 'src/meter-readings/meter-replacement-view';
import { MeterReplacementsService } from 'src/meter-readings/meter-replacements.service';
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
    requestId: 'req-mtr-withdraw',
  };
}

const QL_CTX = makeCtx('mgr-1', 'quanly01', [Role.MANAGER]);
const OTHER_QL_CTX = makeCtx('mgr-2', 'quanly02', [Role.MANAGER]);

const PENDING_ROW: MeterReplacementRow = {
  id: 'mtr-1',
  room_id: 'room-1',
  room_code: 'P202',
  meter_type: MeterType.ELECTRICITY,
  replaced_on: '2026-12-09',
  period: '2026-12',
  old_final_reading: 1725,
  new_start_reading: 0,
  reason: 'Công tơ điện cháy do chập',
  status: 'PENDING',
  requested_by: 'mgr-1',
  requested_by_name: 'Quản lý',
  requested_at: new Date('2026-12-09T03:00:00Z'),
  decided_by: null,
  decided_by_name: null,
  decided_at: null,
  decision_note: null,
};

describe('Rút lại phiếu thay công tơ đang chờ duyệt', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new MeterReplacementsService(
      dataSource,
      {} as BillingCalculatorService,
      auditLogsService as unknown as AuditLogsService,
    );
    return { service, query, auditLogsService };
  }

  it('Quản lý lập phiếu rút phiếu PENDING -> WITHDRAWN, ghi METER_REPLACEMENT_WITHDRAWN', async () => {
    const { service, query, auditLogsService } = setup();
    const withdrawn: MeterReplacementRow = {
      ...PENDING_ROW,
      status: 'WITHDRAWN',
      decided_by: 'mgr-1',
      decided_by_name: 'Quản lý',
      decided_at: new Date('2026-12-09T04:00:00Z'),
    };
    query
      .mockResolvedValueOnce([{ room_id: 'room-1' }]) // phòng của phiếu
      .mockResolvedValueOnce([{ id: 'room-1' }]) // lockRow phòng
      .mockResolvedValueOnce([{ id: 'mtr-1' }]) // lockRow phiếu
      .mockResolvedValueOnce([PENDING_ROW]) // findOne trước
      .mockResolvedValueOnce(undefined) // update
      .mockResolvedValueOnce([withdrawn]); // findOne sau

    const res = await service.withdraw('mtr-1', QL_CTX);

    expect(res).toMatchObject({ id: 'mtr-1', status: 'WITHDRAWN', decidedBy: { id: 'mgr-1' } });
    expect(query).toHaveBeenCalledWith(expect.stringContaining(`set status = 'WITHDRAWN'`), ['mtr-1', 'mgr-1']);
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      QL_CTX,
      expect.objectContaining({ action: 'METER_REPLACEMENT_WITHDRAWN', entityId: 'mtr-1' }),
    );
  });

  it('Quản lý khác người lập không rút được (NOT_REQUESTER)', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ room_id: 'room-1' }])
      .mockResolvedValueOnce([{ id: 'room-1' }])
      .mockResolvedValueOnce([{ id: 'mtr-1' }])
      .mockResolvedValueOnce([PENDING_ROW]);
    await expect(service.withdraw('mtr-1', OTHER_QL_CTX)).rejects.toMatchObject({ code: 'NOT_REQUESTER' });
  });

  it('phiếu đã duyệt không rút được (REQUEST_ALREADY_PROCESSED)', async () => {
    const { service, query } = setup();
    query
      .mockResolvedValueOnce([{ room_id: 'room-1' }])
      .mockResolvedValueOnce([{ id: 'room-1' }])
      .mockResolvedValueOnce([{ id: 'mtr-1' }])
      .mockResolvedValueOnce([{ ...PENDING_ROW, status: 'APPROVED' }]);
    await expect(service.withdraw('mtr-1', QL_CTX)).rejects.toMatchObject({ code: 'REQUEST_ALREADY_PROCESSED' });
  });

  it('phiếu không tồn tại trả RESOURCE_NOT_FOUND', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([]);
    await expect(service.withdraw('mtr-x', QL_CTX)).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });
});
