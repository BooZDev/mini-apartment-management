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
  console.log('US-34 đạt: off, đúng người nhận, nội dung thư và chạy lại không trùng.');
} finally {
  await db.close();
}
