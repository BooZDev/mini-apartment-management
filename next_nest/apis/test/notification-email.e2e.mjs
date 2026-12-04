import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { NotificationEmailService } from '../dist/notifications/notification-email.service.js';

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
  console.log('US-34 đạt: bộ lọc người nhận, nội dung, bốn loại thư, cờ lịch, phân lô, thử lại sau lỗi và quyền đọc.');
} finally {
  await db.close();
}
