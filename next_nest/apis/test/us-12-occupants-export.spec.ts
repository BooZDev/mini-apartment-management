import { StreamableFile } from '@nestjs/common';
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
  requestId: 'req-us12',
};

const ROWS: OccupantRow[] = [
  {
    id: 'occ-1',
    full_name: 'Nguyễn Văn A',
    date_of_birth: '1998-05-10',
    gender: Gender.MALE,
    hometown: 'Hà Nội',
    id_number: '001098000001',
    phone: '0901234567',
    email: null,
    residence_registration_status: ResidenceRegistrationStatus.REGISTERED,
    user_id: 'u1',
    is_anonymized: false,
    note: null,
    stay_id: 'stay-1',
    contract_id: 'contract-1',
    is_primary: true,
    relationship_to_primary: null,
    move_in_date: '2026-09-01',
    move_out_date: null,
    room_id: 'room-1',
    room_code: 'P101',
  },
  {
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
  },
];

describe('US-12: Xuất danh sách người ở ra Excel', () => {
  function setup() {
    const query = jest.fn();
    const manager = { query } as unknown as EntityManager;
    const dataSource = {
      manager,
      transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
    } as unknown as DataSource;
    const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
    const service = new OccupantsService(dataSource, auditLogsService as unknown as AuditLogsService);
    return { service, query, auditLogsService };
  }

  it('xuất file Excel toàn tòa, loại người đã ẩn dữ liệu & người đã rời đi mặc định, ghi nhật ký PERSONAL_DATA_EXPORTED', async () => {
    const { service, query, auditLogsService } = setup();
    query.mockResolvedValueOnce(ROWS);

    const file = await service.export({}, CTX);

    expect(file).toBeInstanceOf(StreamableFile);
    expect(file.getHeaders()).toMatchObject({
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: expect.stringMatching(/^attachment; filename="nguoi-o-\d{8}\.xlsx"$/),
    });

    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('c.ended_on is null');
    expect(sql).toContain('not o.is_anonymized');
    expect(sql).toContain('co.move_out_date is null');
    expect(params).toEqual([]);

    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'PERSONAL_DATA_EXPORTED',
        entityType: 'OCCUPANT',
        entityId: null,
        after: { roomId: null, includeMovedOut: false, count: 2 },
      }),
    );
  });

  it('lọc theo roomId và hỗ trợ includeMovedOut = true khi xuất Excel', async () => {
    const { service, query, auditLogsService } = setup();
    query.mockResolvedValueOnce([ROWS[0]]);

    const file = await service.export({ roomId: 'room-1', includeMovedOut: true }, CTX);

    expect(file).toBeInstanceOf(StreamableFile);
    const [sql, params] = query.mock.calls[0];
    expect(sql).toContain('c.room_id = $1');
    expect(sql).not.toContain('co.move_out_date is null');
    expect(params).toEqual(['room-1']);

    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'PERSONAL_DATA_EXPORTED',
        summary: 'Xuất danh sách 1 người ở của phòng P101',
        after: { roomId: 'room-1', includeMovedOut: true, count: 1 },
      }),
    );
  });

  it('vẫn xuất file Excel hợp lệ và ghi nhật ký count = 0, kèm mã phòng, khi không có người ở', async () => {
    const { service, query, auditLogsService } = setup();
    // Không có dòng người ở nào; mã phòng phải lấy từ bảng phòng
    query.mockImplementation((sql: string) =>
      Promise.resolve(/^\s*select code from public\.rooms/.test(sql) ? [{ code: 'P103' }] : []),
    );

    const file = await service.export({ roomId: 'room-empty' }, CTX);

    expect(file).toBeInstanceOf(StreamableFile);
    expect(auditLogsService.log).toHaveBeenCalledWith(
      expect.anything(),
      CTX,
      expect.objectContaining({
        action: 'PERSONAL_DATA_EXPORTED',
        summary: 'Xuất danh sách 0 người ở của phòng P103',
        after: { roomId: 'room-empty', includeMovedOut: false, count: 0 },
      }),
    );
  });
});
