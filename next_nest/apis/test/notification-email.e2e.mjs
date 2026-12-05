import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { NotificationEmailService } from '../dist/notifications/notification-email.service.js';
import { OccupantRetentionService } from '../dist/occupants/occupant-retention.service.js';

const db = await PGlite.create({ extensions: { btree_gist } });
try {
  await db.exec('create role anon nologin; create role authenticated nologin');
  const migrations = new URL('../../supabase/migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  await db.exec(`
    insert into public.users (username, full_name, password_hash, email, status)
    values ('tenantmail', 'Người thuê có email', 'fixture', 'tenant@example.test', 'ACTIVE'),
           ('tenantnoemail', 'Người thuê thiếu email', 'fixture', null, 'ACTIVE'),
           ('staffmail', 'Nhân viên có email', 'fixture', 'staff@example.test', 'ACTIVE'),
           ('tenantlocked', 'Người thuê đã khóa', 'fixture', 'locked@example.test', 'LOCKED');

    insert into public.user_roles (user_id, role)
    select id, 'TENANT' from public.users where username like 'tenant%';

    insert into public.user_roles (user_id, role)
    select id, 'ACCOUNTANT' from public.users where username = 'staffmail';

    insert into public.notifications (user_id, type, title, message)
    select id, 'INVOICE_ISSUED', 'Hóa đơn mới', 'Có hóa đơn mới cho phòng của bạn'
      from public.users;
  `);

  const source = { query: async (sql) => (await db.query(sql)).rows };
  const outside = new NotificationEmailService(source, { get: () => 'off' });
  assert.equal(await outside.run(), 0);
  const mock = new NotificationEmailService(source, { get: () => 'mock' });
  assert.equal(await mock.run(), 1);
  assert.equal(await mock.run(), 0);

  const { rows } = await db.query(`
    select recipient_email, subject, body
      from public.notification_email_captures
  `);
  assert.deepEqual(rows, [{
    recipient_email: 'tenant@example.test',
    subject: 'Hóa đơn mới',
    body: 'Có hóa đơn mới cho phòng của bạn',
  }]);
  await db.exec(`
    insert into public.notifications (user_id, type, title, message)
    select u.id, events.type, events.title, events.title
      from public.users u
      cross join (values ('INVOICE_DUE_SOON', 'Hóa đơn sắp hạn'),
                         ('INVOICE_OVERDUE', 'Hóa đơn quá hạn'),
                         ('REQUEST_PROCESSED', 'Yêu cầu đã xử lý')) events(type, title)
     where u.username = 'tenantmail';
  `);
  const stopped = new NotificationEmailService(source, {
    get: (key) => key === 'SCHEDULER' ? 'false' : 'mock',
  });
  assert.equal(await stopped.run(), 0);
  const unlocked = new NotificationEmailService(source, {
    get: (key) => key === 'SCHEDULER' ? 'true' : 'mock',
  });
  assert.equal(await unlocked.run(), 3);
  const eventCaptures = await db.query(`
    select n.type from public.notification_email_captures c
    join public.notifications n on n.id = c.notification_id
    order by n.type
  `);
  assert.deepEqual(eventCaptures.rows.map(({ type }) => type), [
    'INVOICE_DUE_SOON', 'INVOICE_ISSUED', 'INVOICE_OVERDUE', 'REQUEST_PROCESSED',
  ]);
  await db.exec(`
    insert into public.notifications (user_id, type, title, message, created_at)
    select u.id, 'REQUEST_PROCESSED', 'Thư thử ' || i, 'Nội dung thử', now() + i * interval '1 second'
      from public.users u
      cross join generate_series(1, 101) i
     where u.username = 'tenantmail';
  `);
  assert.equal(await unlocked.run(), 100);
  const remaining = await db.query(`
    select n.title from public.notifications n
     where n.title like 'Thư thử %'
       and not exists (select 1 from public.notification_email_captures c where c.notification_id = n.id)
  `);
  assert.deepEqual(remaining.rows, [{ title: 'Thư thử 101' }]);
  assert.equal(await unlocked.run(), 1);
  assert.equal(await unlocked.run(), 0);
  await db.exec(`
    insert into public.notifications (user_id, type, title, message)
    select id, 'INVOICE_ISSUED', 'Thư cần thử lại', 'Nội dung thử'
      from public.users where username = 'tenantmail';
  `);
  const unavailable = new NotificationEmailService({
    query: async () => { throw new Error('Lỗi CSDL mô phỏng'); },
  }, { get: () => 'mock' });
  assert.equal(await unavailable.run(), 0);
  assert.equal(await mock.run(), 1);
  assert.equal(await mock.run(), 0);

  await db.exec(`
    insert into public.notifications (user_id, type, title, message)
    select id, 'INVOICE_ISSUED', 'Thư chạy cùng lúc', 'Nội dung thử'
      from public.users where username = 'tenantmail';
  `);
  const secondWorker = new NotificationEmailService(source, { get: () => 'mock' });
  const capturesPerRun = await Promise.all([mock.run(), secondWorker.run()]);
  assert.equal(capturesPerRun.reduce((sum, count) => sum + count, 0), 1);

  const permissions = await db.query(`
    select has_table_privilege('anon', 'public.notification_email_captures', 'SELECT') as anon_read,
           has_table_privilege('authenticated', 'public.notification_email_captures', 'SELECT') as auth_read,
           (select relrowsecurity from pg_class where oid = 'public.notification_email_captures'::regclass) as rls
  `);
  assert.deepEqual(permissions.rows, [{ anon_read: false, auth_read: false, rls: true }]);

  // BR-37: ẩn dữ liệu cá nhân của người đã rời đi đủ 1 năm thì hộp thư thử nghiệm không còn giữ email của họ
  await db.exec(`
    insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
    values ('00000000-0000-4000-8000-000000000101', 'P901', 9, 20, 2000000, false);
    insert into public.occupants (id, full_name, date_of_birth, hometown, id_number, phone, email, user_id)
    select '00000000-0000-4000-8000-000000000201', 'Người thuê có email', '1999-01-01', 'Hà Nội', '001099000901',
           '0900000001', 'tenant@example.test', id
      from public.users where username = 'tenantmail';
    insert into public.contracts (
      id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
      ended_on, monthly_rent, deposit, rent_cycle_months, created_by
    )
    select '00000000-0000-4000-8000-000000000301', 'HDG-P901-2024', '00000000-0000-4000-8000-000000000101',
           '00000000-0000-4000-8000-000000000201', t.id, '2024-01-01', '2024-01-01', '2024-12-31',
           '2024-12-31', 2000000, 2000000, 1, s.id
      from public.users t, public.users s
     where t.username = 'tenantmail' and s.username = 'staffmail';
    insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date)
    values ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000201', true,
            '2024-01-01', '2024-12-31');
  `);
  const queryRows = async (runner, sql, params = []) => (await runner.query(sql, params)).rows;
  const retention = new OccupantRetentionService(
    {
      manager: { query: (sql, params) => queryRows(db, sql, params) },
      query: (sql, params) => queryRows(db, sql, params),
      transaction: (work) => db.transaction((tx) => work({ query: (sql, params) => queryRows(tx, sql, params) })),
    },
    { logSystem: async () => {} },
  );
  assert.deepEqual(await retention.anonymizeDue('2026-12-05'), { anonymized: 1, postponed: 0 });
  const leftovers = await db.query(`
    select count(*)::int as count from public.notification_email_captures c
      join public.notifications n on n.id = c.notification_id
      join public.users u on u.id = n.user_id
     where u.username like 'andanh.%' or c.recipient_email = 'tenant@example.test'
  `);
  assert.deepEqual(leftovers.rows, [{ count: 0 }]);
  console.log('US-34 đạt: bộ lọc người nhận, nội dung, bốn loại thư, cờ lịch, phân lô, thử lại sau lỗi, quyền đọc và xóa thư khi ẩn danh.');
} finally {
  await db.close();
}
