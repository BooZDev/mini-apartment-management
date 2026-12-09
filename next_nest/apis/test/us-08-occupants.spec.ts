import type { DataSource, EntityManager } from 'typeorm';
import type { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { Gender, ResidenceRegistrationStatus } from 'src/occupants/enums/occupant.enum';
import {
  type OccupantRow,
  occupantVisibility,
  toOccupantDetail,
  toOccupantSummary,
} from 'src/occupants/occupant-view';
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
  requestId: 'req-us08',
};

const BASE_ROW: OccupantRow = {
  id: 'occ-1',
  full_name: 'Nguyễn Văn A',
  date_of_birth: '1998-05-10',
  gender: Gender.MALE,
  hometown: 'Hà Nội',
  id_number: '001098000001',
  phone: '0901234567',
  email: 'a@example.com',
  residence_registration_status: ResidenceRegistrationStatus.REGISTERED,
  user_id: 'user-tenant-1',
  is_anonymized: false,
  note: 'Người đứng tên',
  stay_id: 'stay-1',
  contract_id: 'contract-1',
  is_primary: true,
  relationship_to_primary: null,
  move_in_date: '2026-09-01',
  move_out_date: null,
  room_id: 'room-1',
  room_code: 'P101',
};

describe('US-08: Quản lý danh sách người ở', () => {
  describe('Phân quyền hiển thị dữ liệu cá nhân (BR-07, BR-08, BR-09, AC-08-05)', () => {
    it.each([
      [[Role.MANAGER], 'FULL'],
      [[Role.OWNER, Role.MANAGER], 'FULL'],
      [[Role.ACCOUNTANT], 'BASIC'],
      [[Role.TENANT], 'NAME_ONLY'],
      [[Role.OWNER], 'NONE'],
    ])('xác định mức hiển thị cho vai trò %j là %s', (roles, expected) => {
      expect(occupantVisibility(roles)).toBe(expected);
    });

    it('toOccupantSummary ẩn hoàn toàn CCCD và lọc đúng trường theo vai trò', () => {
      const full = toOccupantSummary(BASE_ROW, 'FULL');
      expect(full).not.toHaveProperty('idNumber');
      expect(full).toMatchObject({ id: 'occ-1', roomCode: 'P101', fullName: 'Nguyễn Văn A', isPrimary: true });

      const basic = toOccupantSummary(BASE_ROW, 'BASIC');
      expect(basic).toEqual({ id: 'occ-1', roomCode: 'P101', fullName: 'Nguyễn Văn A', isPrimary: true });

      const nameOnly = toOccupantSummary(BASE_ROW, 'NAME_ONLY');
      expect(nameOnly).toEqual({ fullName: 'Nguyễn Văn A', isPrimary: true });
    });

    it('toOccupantDetail trả đầy đủ CCCD khi chưa ẩn và ẩn các trường cá nhân khi isAnonymized = true (BR-37)', () => {
      expect(toOccupantDetail(BASE_ROW)).toMatchObject({
        fullName: 'Nguyễn Văn A',
        idNumber: '001098000001',
        dateOfBirth: '1998-05-10',
        phone: '0901234567',
      });

      const anonymized = toOccupantDetail({ ...BASE_ROW, is_anonymized: true, move_out_date: '2025-01-01' });
      expect(anonymized).toMatchObject({
        fullName: 'Nguyễn Văn A',
        idNumber: null,
        dateOfBirth: null,
        phone: null,
        hometown: null,
        email: null,
        note: null,
      });
    });
  });

  describe('OccupantsService (thêm, xem chi tiết, ghi nhận rời đi)', () => {
    function setup() {
      const query = jest.fn();
      const insert = jest.fn().mockResolvedValue({ identifiers: [{ id: 'occ-new' }] });
      const update = jest.fn().mockResolvedValue(undefined);
      const manager = {
        query,
        getRepository: jest.fn().mockReturnValue({ insert, update }),
      } as unknown as EntityManager;
      const dataSource = {
        manager,
        transaction: jest.fn((cb: (m: EntityManager) => unknown) => cb(manager)),
      } as unknown as DataSource;
      const auditLogsService = { log: jest.fn().mockResolvedValue(undefined) };
      const service = new OccupantsService(dataSource, auditLogsService as unknown as AuditLogsService);
      return { service, query, insert, update, auditLogsService };
    }

    it('chặn thêm người ở khi ngày vào ở nằm ngoài thời gian hợp đồng', async () => {
      const { service, query } = setup();
      query
        .mockResolvedValueOnce([{ id: 'room-1' }]) // lockRow rooms
        .mockResolvedValueOnce([{ id: 'contract-1', start_date: '2026-09-01', end_date: '2027-08-31' }]);

      await expect(
        service.create(
          'room-1',
          {
            fullName: 'Phạm Văn D',
            dateOfBirth: '2000-02-20',
            hometown: 'Thái Bình',
            idNumber: '034200001234',
            moveInDate: '2026-08-15',
          },
          CTX,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    });

    it('thêm người ở hợp lệ lưu E05, E07 và ghi nhật ký OCCUPANT_CREATED (AC-08-01)', async () => {
      const { service, query, insert, auditLogsService } = setup();
      const createdRow: OccupantRow = {
        ...BASE_ROW,
        id: 'occ-new',
        full_name: 'Phạm Văn D',
        id_number: '034200001234',
        is_primary: false,
        relationship_to_primary: 'Em trai',
        move_in_date: '2026-11-15',
      };
      query
        .mockResolvedValueOnce([{ id: 'room-1' }])
        .mockResolvedValueOnce([{ id: 'contract-1', start_date: '2026-09-01', end_date: '2027-08-31' }])
        .mockResolvedValueOnce([createdRow]);

      const res = await service.create(
        'room-1',
        {
          fullName: 'Phạm Văn D',
          dateOfBirth: '2000-02-20',
          hometown: 'Thái Bình',
          idNumber: '034200001234',
          relationshipToPrimary: 'Em trai',
          moveInDate: '2026-11-15',
        },
        CTX,
      );

      expect(insert).toHaveBeenCalledTimes(2);
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        CTX,
        expect.objectContaining({ action: 'OCCUPANT_CREATED', entityType: 'OCCUPANT', entityId: 'occ-new' }),
      );
      expect(res).toMatchObject({ id: 'occ-new', fullName: 'Phạm Văn D', idNumber: '034200001234' });
    });

    it('xem chi tiết người ở ghi nhật ký PERSONAL_DATA_VIEWED (BR-36, AC-08-05)', async () => {
      const { service, query, auditLogsService } = setup();
      query.mockResolvedValueOnce([BASE_ROW]);

      const res = await service.findOne('occ-1', CTX);
      expect(res.idNumber).toBe('001098000001');
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        CTX,
        expect.objectContaining({ action: 'PERSONAL_DATA_VIEWED', entityType: 'OCCUPANT', entityId: 'occ-1' }),
      );
    });

    it('chặn ghi nhận rời đi đối với người đứng tên hợp đồng (PRIMARY_TENANT_CANNOT_MOVE_OUT)', async () => {
      const { service, query } = setup();
      query.mockResolvedValueOnce([{ id: 'occ-1' }]).mockResolvedValueOnce([BASE_ROW]);

      await expect(service.moveOut('occ-1', { moveOutDate: '2026-11-20' }, CTX)).rejects.toMatchObject({
        code: 'PRIMARY_TENANT_CANNOT_MOVE_OUT',
      });
    });

    it('chặn ghi nhận rời đi khi ngày rời trước ngày vào ở hoặc đã rời đi trước đó', async () => {
      const { service, query } = setup();
      const roommate: OccupantRow = { ...BASE_ROW, id: 'occ-2', is_primary: false, move_in_date: '2026-10-01' };

      query.mockResolvedValueOnce([{ id: 'occ-2' }]).mockResolvedValueOnce([roommate]);
      await expect(service.moveOut('occ-2', { moveOutDate: '2026-09-30' }, CTX)).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });

      query
        .mockResolvedValueOnce([{ id: 'occ-2' }])
        .mockResolvedValueOnce([{ ...roommate, move_out_date: '2026-11-01' }]);
      await expect(service.moveOut('occ-2', { moveOutDate: '2026-11-20' }, CTX)).rejects.toMatchObject({
        code: 'OCCUPANT_ALREADY_MOVED_OUT',
      });
    });

    it('ghi nhận người ở cùng rời đi hợp lệ cập nhật moveOutDate và ghi nhật ký OCCUPANT_MOVED_OUT (AC-08-04)', async () => {
      const { service, query, update, auditLogsService } = setup();
      const roommate: OccupantRow = {
        ...BASE_ROW,
        id: 'occ-2',
        full_name: 'Lê Văn C',
        is_primary: false,
        stay_id: 'stay-2',
        move_in_date: '2026-09-01',
      };
      query
        .mockResolvedValueOnce([{ id: 'occ-2' }])
        .mockResolvedValueOnce([roommate])
        .mockResolvedValueOnce([{ ...roommate, move_out_date: '2026-11-20' }]);

      const res = await service.moveOut('occ-2', { moveOutDate: '2026-11-20' }, CTX);
      expect(update).toHaveBeenCalledWith({ id: 'stay-2' }, { moveOutDate: '2026-11-20' });
      expect(auditLogsService.log).toHaveBeenCalledWith(
        expect.anything(),
        CTX,
        expect.objectContaining({ action: 'OCCUPANT_MOVED_OUT', entityId: 'occ-2' }),
      );
      expect(res.moveOutDate).toBe('2026-11-20');
    });
  });
});
