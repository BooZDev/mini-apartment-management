import { addDays, vnToday } from 'src/common/utils/date.util';
import { IdempotencyModule } from 'src/idempotency/idempotency.module';
import { TenantPortalModule } from 'src/tenant-portal/tenant-portal.module';
import { DEMO_HASH, startAuthApp, type AuthApp } from './support/auth-app';

const U = (n: number) => `00000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;
const R = (n: number) => `00000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`;
const O = (n: number) => `00000000-0000-4000-8000-0000000003${String(n).padStart(2, '0')}`;
const C = (n: number) => `00000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`;
const REQ = {
  lampP102: '00000000-0000-4000-8000-000000000701',
  addOccupantP101: '00000000-0000-4000-8000-000000000702',
  windowP103: '00000000-0000-4000-8000-000000000703',
};

// P103 kết thúc 10 ngày trước hôm nay: người thuê còn trong 30 ngày chỉ đọc
const T = vnToday();
const d = (offset: number) => addDays(T, offset);

const FORBIDDEN = { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này' };
const BAD_TRANSITION = { code: 'INVALID_STATUS_TRANSITION', message: 'Không chuyển được sang trạng thái này' };
const WRONG_TYPE = { code: 'INVALID_REQUEST_TYPE', message: 'Thao tác không áp dụng cho loại yêu cầu này' };

describe('US-31: yêu cầu sửa chữa, phản ánh (đăng nhập, phiên thật trên PGlite)', () => {
  let t: AuthApp;
  // Yêu cầu tạo trong các test trước, dùng lại theo thứ tự của tc-31
  let faucetId: string;
  let gasId: string;

  beforeAll(async () => {
    t = await startAuthApp(
      `
      insert into public.users (id, username, password_hash, full_name, status, must_change_password)
      values
        ('${U(1)}', 'nguoithue_p101', '${DEMO_HASH}', 'Nguyễn Văn An', 'ACTIVE', false),
        ('${U(2)}', 'nguoithue_p102', '${DEMO_HASH}', 'Trần Thị Dung', 'ACTIVE', false),
        ('${U(3)}', 'nguoithue_p103', '${DEMO_HASH}', 'Lê Thị Hoa', 'ACTIVE', false),
        ('${U(10)}', 'quanly01', '${DEMO_HASH}', 'Quản lý', 'ACTIVE', false),
        ('${U(11)}', 'ketoan01', '${DEMO_HASH}', 'Kế toán', 'ACTIVE', false),
        ('${U(12)}', 'chunha01', '${DEMO_HASH}', 'Chủ nhà', 'ACTIVE', false);
      insert into public.user_roles (user_id, role)
      values ('${U(1)}', 'TENANT'), ('${U(2)}', 'TENANT'), ('${U(3)}', 'TENANT'),
             ('${U(10)}', 'MANAGER'), ('${U(11)}', 'ACCOUNTANT'), ('${U(12)}', 'OWNER');
      insert into public.rooms (id, code, floor, area_m2, listed_price, is_under_maintenance)
      values ('${R(1)}', 'P101', 1, 25, 3000000, false), ('${R(2)}', 'P102', 1, 25, 2800000, false),
             ('${R(3)}', 'P103', 1, 25, 2900000, false);
      insert into public.occupants (id, full_name, date_of_birth, hometown, id_number)
      values ('${O(1)}', 'Nguyễn Văn An', '1998-01-01', 'Hà Nội', '001098000001'),
             ('${O(2)}', 'Trần Thị Dung', '1999-01-01', 'Nam Định', '036099000002'),
             ('${O(3)}', 'Lê Thị Hoa', '1997-01-01', 'Hải Phòng', '031097000003');
      insert into public.contracts (
        id, contract_number, room_id, primary_occupant_id, tenant_user_id, signed_on, start_date, end_date,
        ended_on, monthly_rent, deposit, created_by
      )
      values
        ('${C(1)}', 'HDG-P101-2026', '${R(1)}', '${O(1)}', '${U(1)}', '${d(-90)}', '${d(-90)}', '${d(275)}', null, 3000000, 3000000, '${U(10)}'),
        ('${C(2)}', 'HDG-P102-2026', '${R(2)}', '${O(2)}', '${U(2)}', '${d(-90)}', '${d(-90)}', '${d(275)}', null, 2800000, 2800000, '${U(10)}'),
        ('${C(3)}', 'HDG-P103-2026', '${R(3)}', '${O(3)}', '${U(3)}', '${d(-300)}', '${d(-300)}', '${d(65)}', '${d(-10)}', 2900000, 2900000, '${U(10)}');
      insert into public.contract_occupants (contract_id, occupant_id, is_primary, move_in_date, move_out_date)
      values ('${C(1)}', '${O(1)}', true, '${d(-90)}', null), ('${C(2)}', '${O(2)}', true, '${d(-90)}', null),
             ('${C(3)}', '${O(3)}', true, '${d(-300)}', '${d(-10)}');
      insert into public.tenant_requests (
        id, type, room_id, contract_id, title, description, occupant_change_action, proposed_data, status,
        submitted_by, submitted_at, handled_by, handled_at, response_note
      )
      values
        ('${REQ.lampP102}', 'MAINTENANCE', '${R(2)}', '${C(2)}', 'Bóng đèn hành lang tầng 1 bị cháy', null, null, null,
         'NEW', '${U(2)}', now() - interval '3 days', null, null, null),
        ('${REQ.addOccupantP101}', 'OCCUPANT_CHANGE', '${R(1)}', '${C(1)}', 'Thêm người ở Nguyễn Văn Dũng', null, 'ADD',
         '{"fullName": "Nguyễn Văn Dũng"}', 'PENDING', '${U(1)}', now() - interval '2 days', null, null, null),
        ('${REQ.windowP103}', 'MAINTENANCE', '${R(3)}', '${C(3)}', 'Cửa sổ phòng ngủ kẹt', null, null, null,
         'DONE', '${U(3)}', now() - interval '20 days', '${U(10)}', now() - interval '15 days', 'Đã sửa bản lề');
    `,
      { imports: [IdempotencyModule, TenantPortalModule] },
    );
  });

  afterAll(async () => {
    await t?.close();
  });

  const send = async (username: string, body: Record<string, unknown>) =>
    (await t.login(username)).post('/api/v1/me/requests').send({ type: 'MAINTENANCE', ...body });
  const requestCount = async () =>
    Number((await t.db.query<{ n: string }>(`select count(*) as n from public.tenant_requests`)).rows[0].n);
  const statusOf = async (id: string) =>
    (await t.db.query<{ status: string }>(`select status from public.tenant_requests where id = $1`, [id])).rows[0].status;
  const notificationsOf = async (userId: string) =>
    (
      await t.db.query<{ title: string; message: string }>(
        `select title, message from public.notifications where user_id = $1 order by created_at`,
        [userId],
      )
    ).rows;
  const setStatus = async (id: string, body: Record<string, unknown>) =>
    (await t.login('quanly01')).patch(`/api/v1/requests/${id}/status`).send(body);
  const expectFieldError = (body: { error: { code: string; details?: unknown[] } }, field: string, message: string) => {
    expect(body.error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field, message })]));
  };

  it('TC-31-01: người thuê gửi yêu cầu sửa chữa, yêu cầu ở trạng thái Mới gắn với phòng của mình', async () => {
    const res = await send('nguoithue_p101', {
      title: 'Vòi nước nhà tắm bị rỉ',
      description: 'Vòi rỉ nước liên tục từ tối 30/11',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      type: 'MAINTENANCE',
      status: 'NEW',
      roomCode: 'P101',
      title: 'Vòi nước nhà tắm bị rỉ',
      submittedBy: { fullName: 'Nguyễn Văn An' },
      handledBy: null,
      responseNote: null,
    });
    expect(res.body.data.submittedAt).toBeTruthy();
    faucetId = res.body.data.id;
  });

  it('TC-31-02: tiêu đề trống, toàn khoảng trắng, 4 ký tự sau khi bỏ khoảng trắng, 101 ký tự đều bị từ chối', async () => {
    const before = await requestCount();
    const cases: [string, string][] = [
      ['', 'Tiêu đề không được để trống'],
      ['   ', 'Tiêu đề không được để trống'],
      ['  Hỏng  ', 'Tiêu đề từ 5 đến 100 ký tự'],
      ['a'.repeat(101), 'Tiêu đề từ 5 đến 100 ký tự'],
    ];
    for (const [title, message] of cases) {
      const res = await send('nguoithue_p101', { title });
      expect(res.status).toBe(400);
      expectFieldError(res.body, 'title', message);
    }
    expect(await requestCount()).toBe(before);
  });

  it('TC-31-03: tiêu đề đúng 5 ký tự và đúng 100 ký tự (mô tả trống) đều gửi được', async () => {
    const short = await send('nguoithue_p101', { title: 'Rỉ ga' });
    expect(short.status).toBe(201);
    expect(short.body.data.status).toBe('NEW');
    gasId = short.body.data.id;

    const long = await send('nguoithue_p101', { title: 'b'.repeat(100) });
    expect(long.status).toBe(201);
    expect(long.body.data.description).toBeNull();
  });

  it('TC-31-04: mô tả 1.001 ký tự bị từ chối; đúng 1.000 ký tự gửi được', async () => {
    const before = await requestCount();
    const tooLong = await send('nguoithue_p101', { title: 'Tủ lạnh không lạnh', description: 'c'.repeat(1001) });
    expect(tooLong.status).toBe(400);
    expectFieldError(tooLong.body, 'description', 'Mô tả tối đa 1.000 ký tự');
    expect(await requestCount()).toBe(before);

    const ok = await send('nguoithue_p101', { title: 'Tủ lạnh không lạnh', description: 'c'.repeat(1000) });
    expect(ok.status).toBe(201);
  });

  it('TC-31-05: gửi kèm mã phòng khác hoặc kèm thay đổi người ở bị từ chối, không tạo yêu cầu nào', async () => {
    const before = await requestCount();
    const withRoom = await send('nguoithue_p101', { title: 'Điều hòa chảy nước', roomId: R(2) });
    expect(withRoom.status).toBe(400);
    expectFieldError(withRoom.body, 'roomId', 'Trường này không được phép gửi');

    const withChange = await send('nguoithue_p101', { title: 'Điều hòa chảy nước', occupantChange: { action: 'ADD' } });
    expect(withChange.status).toBe(400);
    expectFieldError(withChange.body, 'occupantChange', 'Yêu cầu sửa chữa không kèm thay đổi người ở');

    expect(await requestCount()).toBe(before);
  });

  it('TC-31-06: người thuê chỉ thấy yêu cầu của phòng mình, mới nhất trước', async () => {
    const res = await (await t.login('nguoithue_p101')).get('/api/v1/me/requests').expect(200);
    const rows = res.body.data as { id: string; title: string; status: string; roomCode: string }[];

    expect(rows.every((r) => r.roomCode === 'P101')).toBe(true);
    expect(rows.map((r) => r.title)).not.toContain('Bóng đèn hành lang tầng 1 bị cháy');
    expect(rows.map((r) => r.id)).toEqual(expect.arrayContaining([faucetId, gasId, REQ.addOccupantP101]));
    expect(rows.find((r) => r.id === REQ.addOccupantP101)?.status).toBe('PENDING');
    // Yêu cầu gửi trước đó 2 ngày nằm cuối danh sách
    expect(rows[rows.length - 1].id).toBe(REQ.addOccupantP101);
  });

  it('TC-31-07: Quản lý thấy yêu cầu Mới của mọi phòng; chuyển sang Đang xử lý thì người thuê thấy phản hồi, chưa có thông báo', async () => {
    const manager = await t.login('quanly01');
    const list = await manager.get('/api/v1/requests').query({ type: 'MAINTENANCE', status: 'NEW' }).expect(200);
    const rooms = new Set((list.body.data as { roomCode: string }[]).map((r) => r.roomCode));
    expect([...rooms]).toEqual(expect.arrayContaining(['P101', 'P102']));

    const notificationsBefore = await notificationsOf(U(1));
    const res = await setStatus(faucetId, { status: 'IN_PROGRESS', responseNote: 'Thợ sẽ đến sáng 03/12' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'IN_PROGRESS',
      handledBy: { fullName: 'Quản lý' },
      responseNote: 'Thợ sẽ đến sáng 03/12',
    });
    expect(res.body.data.handledAt).toBeTruthy();

    const mine = await (await t.login('nguoithue_p101')).get('/api/v1/me/requests').expect(200);
    expect((mine.body.data as { id: string; status: string; responseNote: string }[]).find((r) => r.id === faucetId)).toMatchObject({
      status: 'IN_PROGRESS',
      responseNote: 'Thợ sẽ đến sáng 03/12',
    });
    expect(await notificationsOf(U(1))).toEqual(notificationsBefore);
  });

  it('TC-31-08: chuyển sang Hoàn thành thì người gửi nhận thông báo kèm phản hồi', async () => {
    const res = await setStatus(faucetId, { status: 'DONE', responseNote: 'Đã thay vòi mới' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('DONE');

    const tenant = await t.login('nguoithue_p101');
    const notifications = (await tenant.get('/api/v1/notifications').expect(200)).body.data as { title: string; message: string }[];
    expect(notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Yêu cầu đã hoàn thành',
          message: 'Yêu cầu "Vòi nước nhà tắm bị rỉ" đã hoàn thành: Đã thay vòi mới',
        }),
      ]),
    );
  });

  it('TC-31-09: từ chối cần lý do, lý do tối đa 500 ký tự; từ chối xong người gửi nhận thông báo', async () => {
    const noReason = await setStatus(REQ.lampP102, { status: 'REJECTED' });
    expect(noReason.status).toBe(400);
    expectFieldError(noReason.body, 'responseNote', 'Cần ghi lý do từ chối');

    const tooLong = await setStatus(REQ.lampP102, { status: 'REJECTED', responseNote: 'x'.repeat(501) });
    expect(tooLong.status).toBe(400);
    expectFieldError(tooLong.body, 'responseNote', 'Phản hồi tối đa 500 ký tự');
    expect(await statusOf(REQ.lampP102)).toBe('NEW');

    const reason = 'Đèn hành lang do tòa nhà thay theo lịch, không cần gửi yêu cầu';
    const ok = await setStatus(REQ.lampP102, { status: 'REJECTED', responseNote: reason });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('REJECTED');
    expect(await notificationsOf(U(2))).toEqual([
      { title: 'Yêu cầu bị từ chối', message: `Yêu cầu "Bóng đèn hành lang tầng 1 bị cháy" bị từ chối: ${reason}` },
    ]);
  });

  it('TC-31-10: chuyển sai vòng đời đều bị 409, trạng thái và thông báo không đổi', async () => {
    const notificationsBefore = [...(await notificationsOf(U(1))), ...(await notificationsOf(U(2)))];
    const cases: [string, string][] = [
      [faucetId, 'IN_PROGRESS'],
      [REQ.lampP102, 'IN_PROGRESS'],
      [gasId, 'DONE'],
      [gasId, 'NEW'],
    ];
    for (const [id, status] of cases) {
      const before = await statusOf(id);
      const res = await setStatus(id, { status });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject(BAD_TRANSITION);
      expect(await statusOf(id)).toBe(before);
    }
    expect([...(await notificationsOf(U(1))), ...(await notificationsOf(U(2)))]).toEqual(notificationsBefore);
  });

  it('TC-31-11: dùng thao tác của loại yêu cầu khác bị 409, hai yêu cầu giữ nguyên', async () => {
    const statusRes = await setStatus(REQ.addOccupantP101, { status: 'IN_PROGRESS' });
    expect(statusRes.status).toBe(409);
    expect(statusRes.body.error).toMatchObject(WRONG_TYPE);

    const approveRes = await (await t.login('quanly01')).post(`/api/v1/requests/${gasId}/approve`).send({});
    expect(approveRes.status).toBe(409);
    expect(approveRes.body.error).toMatchObject(WRONG_TYPE);

    expect(await statusOf(REQ.addOccupantP101)).toBe('PENDING');
    expect(await statusOf(gasId)).toBe('NEW');
  });

  it('TC-31-12: trạng thái không có trong danh sách bị 400', async () => {
    const res = await setStatus(gasId, { status: 'CLOSED' });
    expect(res.status).toBe(400);
    expectFieldError(res.body, 'status', 'Trạng thái chỉ gồm NEW, IN_PROGRESS, DONE, REJECTED');
  });

  it('TC-31-13: người thuê chỉ đọc không gửi được yêu cầu nhưng vẫn xem được yêu cầu cũ', async () => {
    const before = await requestCount();
    const res = await send('nguoithue_p103', { title: 'Bồn cầu bị rò nước' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'TENANT_READ_ONLY', message: 'Hợp đồng đã kết thúc, tài khoản chỉ còn quyền xem' });
    expect(await requestCount()).toBe(before);

    const mine = await (await t.login('nguoithue_p103')).get('/api/v1/me/requests').expect(200);
    expect((mine.body.data as { id: string; status: string }[]).map((r) => [r.id, r.status])).toEqual([[REQ.windowP103, 'DONE']]);
  });

  it('TC-31-14: Kế toán, Chủ nhà gửi, xem danh sách, chuyển trạng thái đều bị 403', async () => {
    const before = await requestCount();
    for (const username of ['ketoan01', 'chunha01']) {
      const agent = await t.login(username);
      const sent = await agent.post('/api/v1/me/requests').send({ type: 'MAINTENANCE', title: 'Máy lạnh kêu to' });
      expect(sent.status).toBe(403);
      expect(sent.body.error).toMatchObject(FORBIDDEN);
      expect((await agent.get('/api/v1/requests')).status).toBe(403);
      const moved = await agent.patch(`/api/v1/requests/${gasId}/status`).send({ status: 'IN_PROGRESS' });
      expect(moved.status).toBe(403);
      expect(moved.body.error).toMatchObject(FORBIDDEN);
    }
    expect(await requestCount()).toBe(before);
    expect(await statusOf(gasId)).toBe('NEW');
  });

  it('TC-31-15: người thuê không xem danh sách của Quản lý, không tự chuyển trạng thái yêu cầu của mình', async () => {
    const tenant = await t.login('nguoithue_p101');
    expect((await tenant.get('/api/v1/requests')).status).toBe(403);
    const res = await tenant.patch(`/api/v1/requests/${gasId}/status`).send({ status: 'DONE' });
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject(FORBIDDEN);
    expect(await statusOf(gasId)).toBe('NEW');
  });

  it('TC-31-16: chưa đăng nhập thì gửi, xem, chuyển trạng thái đều bị 401', async () => {
    const anonymous = t.browser();
    const responses = [
      await anonymous.post('/api/v1/me/requests').send({ type: 'MAINTENANCE', title: 'Máy lạnh kêu to' }),
      await anonymous.get('/api/v1/me/requests'),
      await anonymous.patch(`/api/v1/requests/${gasId}/status`).send({ status: 'IN_PROGRESS' }),
    ];
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({ code: 'UNAUTHENTICATED', message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại' });
    }
  });
});
