import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { Gender, ResidenceRegistrationStatus } from 'src/occupants/enums/occupant.enum';
import type { OccupantRow } from 'src/occupants/occupant-view';
import { OccupantsService } from 'src/occupants/occupants.service';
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
  requestId: 'req-us11',
};

const ROW: OccupantRow = {
  id: 'occ-2',
  full_name: 'Lê Văn C',
  date_of_birth: '1999-08-20',
  gender: Gender.MALE,
  hometown: 'Nam Định',
  id_number: '036099000002',
  phone: '0907654321',
  email: null,
  residence_registration_status: ResidenceRegistrationStatus.NOT_REGISTERED,
  user_id: null,
  is_anonymized: false,
  note: null,
  stay_id: 'stay-2',
  contract_id: 'contract-1',
  is_primary: false,
  relationship_to_primary: 'Bạn cùng phòng',
  move_in_date: '2026-09-01',
  move_out_date: null,
  room_id: 'room-1',
  room_code: 'P101',
};

describe('US-11: Ghi nhận tình trạng khai báo tạm trú', () => {
  function setup() {
    const query = jest.fn();
    const update = jest.fn().mockResolvedValue(undefined);
    const manager = {
      query,
      getRepository: jest.fn().mockReturnValue({ update }),
    } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) } as unknown as AuditLogsService;
    const service = new OccupantsService(dataSource, auditLogsService);
    return { service, query, update, auditLogsService };
  }

  it('cập nhật trạng thái từ NOT_REGISTERED sang REGISTERED và ghi nhật ký OCCUPANT_UPDATED', async () => {
    const { service, query, update, auditLogsService } = setup();
    const updatedRow: OccupantRow = {
      ...ROW,
      residence_registration_status: ResidenceRegistrationStatus.REGISTERED,
    };
    query
      .mockResolvedValueOnce([{ id: 'occ-2' }]) // lockRow
      .mockResolvedValueOnce([ROW]) // before
      .mockResolvedValueOnce([updatedRow]); // after

    const res = await service.update(
      'occ-2',
      { residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED },
      CTX,
    );

    expect(update).toHaveBeenCalledWith(
      { id: 'occ-2' },
      { residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED },
    );
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'OCCUPANT_UPDATED',
        entityType: 'OCCUPANT',
        entityId: 'occ-2',
        after: {
          changedFields: ['residenceRegistrationStatus'],
          residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED,
        },
      }),
    );
    expect(res.residenceRegistrationStatus).toBe(ResidenceRegistrationStatus.REGISTERED);
  });

  it('cho phép chuyển ngược từ REGISTERED về NOT_REGISTERED khi cần điều chỉnh', async () => {
    const { service, query, update } = setup();
    query
      .mockResolvedValueOnce([{ id: 'occ-2' }])
      .mockResolvedValueOnce([{ ...ROW, residence_registration_status: ResidenceRegistrationStatus.REGISTERED }])
      .mockResolvedValueOnce([ROW]);

    const res = await service.update(
      'occ-2',
      { residenceRegistrationStatus: ResidenceRegistrationStatus.NOT_REGISTERED },
      CTX,
    );

    expect(update).toHaveBeenCalledWith(
      { id: 'occ-2' },
      { residenceRegistrationStatus: ResidenceRegistrationStatus.NOT_REGISTERED },
    );
    expect(res.residenceRegistrationStatus).toBe(ResidenceRegistrationStatus.NOT_REGISTERED);
  });

  it('không ghi giá trị trường cá nhân (CCCD, SĐT) vào nhật ký khi cập nhật kèm tạm trú (BR-09, BR-36)', async () => {
    const { service, query, auditLogsService } = setup();
    query
      .mockResolvedValueOnce([{ id: 'occ-2' }])
      .mockResolvedValueOnce([ROW])
      .mockResolvedValueOnce([{ ...ROW, residence_registration_status: ResidenceRegistrationStatus.REGISTERED }]);

    await service.update(
      'occ-2',
      {
        phone: '0988777666',
        residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED,
      },
      CTX,
    );

    const logArg = (auditLogsService.log as jest.Mock).mock.calls[0][2];
    expect(logArg.after.changedFields).toEqual(['phone', 'residenceRegistrationStatus']);
    expect(logArg.after).not.toHaveProperty('phone');
    expect(logArg.after.residenceRegistrationStatus).toBe(ResidenceRegistrationStatus.REGISTERED);
  });

  it('trả 404 RESOURCE_NOT_FOUND khi không tìm thấy người ở', async () => {
    const { service, query } = setup();
    query.mockResolvedValueOnce([]);

    await expect(
      service.update('occ-missing', { residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED }, CTX),
    ).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
  });

  it('chặn cập nhật hồ sơ đã bị ẩn dữ liệu cá nhân sau 1 năm (OCCUPANT_ANONYMIZED, BR-37)', async () => {
    const { service, query, update } = setup();
    query.mockResolvedValueOnce([{ id: 'occ-old' }]).mockResolvedValueOnce([{ ...ROW, id: 'occ-old', is_anonymized: true }]);

    await expect(
      service.update('occ-old', { residenceRegistrationStatus: ResidenceRegistrationStatus.REGISTERED }, CTX),
    ).rejects.toMatchObject({ code: 'OCCUPANT_ANONYMIZED' });
    expect(update).not.toHaveBeenCalled();
  });
});
