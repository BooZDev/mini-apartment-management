import { addDays, vnToday } from 'src/common/utils/date.util';
import { ReportsModule } from 'src/reports/reports.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = { owner: '00000000-0000-4000-8000-000000000101', manager: '00000000-0000-4000-8000-000000000102',
  accountant: '00000000-0000-4000-8000-000000000103', tenant: '00000000-0000-4000-8000-000000000104' };
const R = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const O = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const C = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`;

// TC-26-03: ba hợp đồng hết hạn hôm nay, sau 30 ngày, sau 31 ngày (tính theo ngày chạy test)
const T = vnToday();
const d = (offset: number) => addDays(T, offset);

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' };
const UNAUTHENTICATED = { code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' };

describe('US-25, US-26: báo cáo lợi nhuận, lấp đầy qua API (đăng nhập, phiên thật, SQL thật trên PGlite)', () => {
  let t: AuthApp;

  beforeAll(async () => {
    const contracts = [
      [1, 'P101', d(-300), d(0)],
      [2, 'P102', d(-300), d(30)],
      [3, 'P103', d(-300), d(31)],
    ] as const;
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values ('${U.owner}', 'chunha01', '${DEMO_HASH}', 'Chủ nhà', 'ACTIVE', false),
             ('${U.manager}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
             ('${U.accountant}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
             ('${U.tenant}', 'nguoithue_p101', '${DEMO_HASH}', 'Người thuê', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U.owner}', 'OWNER'), ('${U.manager}', 'MANAGER'), ('${U.accountant}', 'ACCOUNTANT'), ('${U.tenant}', 'TENANT');
      ${contracts
        .map(
          ([n, code, start, end]) => `
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${R(n)}', '${code}', 1, 25, 3000000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${O(n)}', 'Người thuê ${code}', '1998-01-01', 'Hà Nội', '00109800000${n}');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        monthly_rent, deposit, created_by
      )
      values ('${C(n)}', 'HDG-${code}', '${R(n)}', '${O(n)}', '${U.tenant}', '${start}', '${start}', '${end}', 3000000, 3000000, '${U.manager}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date)
      values ('${C(n)}', '${O(n)}', true, '${start}');`,
        )
        .join('\n')}
    `,
      { imports: [ReportsModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  describe('US-25: báo cáo thu, chi, lợi nhuận (RPT-03)', () => {
    const profit = '/api/v1/reports/profit';

    it('TC-25-03: đúng 12 tháng (2026-01 đến 2026-12) trả 200 với đủ 12 dòng tháng theo thứ tự', async () => {
      const owner = await t.login('chunha01');
      const res = await owner.get(profit).query({ fromMonth: '2026-01', toMonth: '2026-12' }).expect(200);
      const months = (res.body.data as { month: string }[]).map((r) => r.month);
      expect(months).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`));
    });

    it('TC-25-06: thiếu fromMonth hoặc nhập 2026/10 thì 400, chỉ rõ trường', async () => {
      const owner = await t.login('chunha01');
      const missing = await owner.get(profit).query({ toMonth: '2026-12' }).expect(400);
      expect(missing.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'fromMonth', message: 'Từ tháng không được để trống' })]),
      );
      const slash = await owner.get(profit).query({ fromMonth: '2026/10', toMonth: '2026-12' }).expect(400);
      expect(slash.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'fromMonth', message: 'Từ tháng phải có dạng YYYY-MM' })]),
      );
    });

    it('TC-25-07: Kế toán, Quản lý, người thuê bị 403', async () => {
      for (const username of ['ketoan01', 'quanly01', 'nguoithue_p101']) {
        const res = await (await t.login(username)).get(profit).query({ fromMonth: '2026-10', toMonth: '2026-11' });
        expect(res.status).toBe(403);
        expect(res.body.error).toMatchObject(FORBIDDEN);
      }
    });

    it('TC-25-08: chưa đăng nhập bị 401', async () => {
      const res = await t.browser().get(profit).query({ fromMonth: '2026-10', toMonth: '2026-11' }).expect(401);
      expect(res.body.error).toMatchObject(UNAUTHENTICATED);
    });
  });

  describe('US-26: báo cáo tỷ lệ lấp đầy (RPT-04)', () => {
    const occupancy = '/api/v1/reports/occupancy';
    const expiring = (body: { data: { expiringContracts: { roomCode: string; endDate: string }[] } }) =>
      body.data.expiringContracts.map((c) => [c.roomCode, c.endDate]);

    it('TC-26-03: mặc định 30 ngày gồm hợp đồng hết hạn hôm nay và ngày thứ 30, không gồm ngày thứ 31; chọn 0 ngày chỉ còn hôm nay', async () => {
      const owner = await t.login('chunha01');
      const byDefault = await owner.get(occupancy).expect(200);
      expect(expiring(byDefault.body)).toEqual([
        ['P101', d(0)],
        ['P102', d(30)],
      ]);
      const zero = await owner.get(occupancy).query({ expiringWithinDays: 0 }).expect(200);
      expect(expiring(zero.body)).toEqual([['P101', d(0)]]);
      const wider = await owner.get(occupancy).query({ expiringWithinDays: 31 }).expect(200);
      expect(expiring(wider.body)).toEqual([
        ['P101', d(0)],
        ['P102', d(30)],
        ['P103', d(31)],
      ]);
    });

    it('Quản lý xem được báo cáo lấp đầy', async () => {
      await (await t.login('quanly01')).get(occupancy).expect(200);
    });

    it('TC-26-06: Kế toán, người thuê bị 403; chưa đăng nhập bị 401', async () => {
      for (const username of ['ketoan01', 'nguoithue_p101']) {
        const res = await (await t.login(username)).get(occupancy);
        expect(res.status).toBe(403);
        expect(res.body.error).toMatchObject(FORBIDDEN);
      }
      const anonymous = await t.browser().get(occupancy).expect(401);
      expect(anonymous.body.error).toMatchObject(UNAUTHENTICATED);
    });
  });
});
