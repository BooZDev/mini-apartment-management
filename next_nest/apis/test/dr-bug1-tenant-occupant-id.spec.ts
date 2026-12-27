import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = {
  manager: '00000000-0000-4000-8000-000000000102',
  tenant: '00000000-0000-4000-8000-000000000104',
};
const ROOM = '00000000-0000-4000-8000-000000000201';
const CONTRACT = '00000000-0000-4000-8000-000000000401';
const NO = {
  primary: '00000000-0000-4000-8000-000000000301',
  roommate: '00000000-0000-4000-8000-000000000302',
  movedOut: '00000000-0000-4000-8000-000000000303',
};
const ROOMMATE_PII = {
  idNumber: '036099000302',
  phone: '0912345602',
  dateOfBirth: '1999-03-03',
  hometown: 'Nam Định',
};

describe('DR-BUG-01 [L3]: Người thuê gửi yêu cầu MOVE_OUT/UPDATE người ở (US-10) qua /me/contract', () => {
  let t: AuthApp;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.tenant}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.manager}', 'MANAGER'), ('${U.tenant}', 'TENANT');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${ROOM}', 'P101', 1, 25, 3500000, false);
      insert into public.occupants (id, full_name, phone, date_of_birth, hometown, id_number)
      values ('${NO.primary}', 'Nguyễn Văn An', '0901112233', '1998-01-01', 'Hà Nội', '001098000301'),
             ('${NO.roommate}', 'Lê Văn Cường', '${ROOMMATE_PII.phone}', '${ROOMMATE_PII.dateOfBirth}', '${ROOMMATE_PII.hometown}', '${ROOMMATE_PII.idNumber}'),
             ('${NO.movedOut}', 'Trần Văn Cũ', '0912345603', '1997-05-05', 'Hải Phòng', '031097000303');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${CONTRACT}', 'HDG-P101-2026', '${ROOM}', '${NO.primary}', '${U.tenant}',
              '2026-08-25', '2026-09-01', '2027-08-31', 3500000, 3500000, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, relationship_to_primary, move_in_date, move_out_date)
      values ('${CONTRACT}', '${NO.primary}', true, 'Bản thân', '2026-09-01', null),
             ('${CONTRACT}', '${NO.roommate}', false, 'Bạn cùng phòng', '2026-09-01', null),
             ('${CONTRACT}', '${NO.movedOut}', false, 'Bạn cùng phòng', '2026-09-01', '2026-10-15');
    `,
      { imports: [IdempotencyModule, TenantPortalModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  it('GET /api/v1/me/occupants trả về id người đang ở (không lộ PII, loại người đã rời đi) để gửi yêu cầu MOVE_OUT (US-10)', async () => {
    const tenant = await t.login('nguoithue_p101');
    const occRes = await tenant.get('/api/v1/me/occupants').expect(200);

    // Không lộ dữ liệu cá nhân nhạy cảm của người cùng phòng
    const rawBody = JSON.stringify(occRes.body);
    for (const secret of Object.values(ROOMMATE_PII)) {
      expect(rawBody).not.toContain(secret);
    }

    const selectable = (occRes.body.data ?? []) as Array<{
      id: string;
      fullName: string;
      isPrimary: boolean;
    }>;

    expect(selectable.map((o) => o.id)).toEqual(expect.arrayContaining([NO.primary, NO.roommate]));
    expect(selectable.map((o) => o.id)).not.toContain(NO.movedOut);

    // Dùng trực tiếp occupant.id trả về từ /me/occupants để gửi yêu cầu MOVE_OUT (TEN-07)
    const roommate = selectable.find((o) => o.fullName === 'Lê Văn Cường');
    expect(roommate?.id).toBe(NO.roommate);

    const createRes = await tenant
      .post('/api/v1/me/requests')
      .send({
        type: 'OCCUPANT_CHANGE',
        title: 'Báo bạn cùng phòng rời đi',
        description: 'Bạn Lê Văn Cường chuyển đi cuối tháng',
        occupantChange: {
          action: 'MOVE_OUT',
          occupantId: roommate!.id,
          moveOutDate: '2026-12-27',
        },
      })
      .expect(201);

    expect(createRes.body.data.status).toBe('PENDING');
  });

  it('Hồi quy TC-29-10 & TC-30-02: /me/room và /me/contract vẫn chỉ trả fullName và isPrimary', async () => {
    const tenant = await t.login('nguoithue_p101');
    const roomRes = await tenant.get('/api/v1/me/room').expect(200);
    for (const occ of roomRes.body.data.occupants as Record<string, unknown>[]) {
      expect(Object.keys(occ).sort()).toEqual(['fullName', 'isPrimary']);
    }
    const contractRes = await tenant.get('/api/v1/me/contract').expect(200);
    for (const occ of contractRes.body.data.occupants as Record<string, unknown>[]) {
      expect(Object.keys(occ).sort()).toEqual(['fullName', 'isPrimary']);
    }
  });
});
