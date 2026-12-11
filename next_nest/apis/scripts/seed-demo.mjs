// Bộ dữ liệu thử cho cả nhóm: bảng giá, 10 phòng, 6 hợp đồng, người ở, 3 kỳ hóa đơn, thanh toán,
// phiếu điều chỉnh, yêu cầu hủy, thanh lý, yêu cầu của người thuê, khoản chi.
// Tạo qua API nên số tiền, trạng thái, nhật ký đều đúng quy tắc nghiệp vụ. Ngày tính theo hôm nay.
// Chỉ chạy trên CSDL chưa có phòng nào (ví dụ CSDL thử vừa khởi tạo bằng `pnpm db:test`).
//   pnpm db:demo                         (API ở http://localhost:3001)
//   pnpm db:demo http://localhost:3101   (API ở địa chỉ khác)
import crypto from 'node:crypto';

const API = `${(process.argv[2] ?? process.env.API_URL ?? 'http://localhost:3001').replace(/\/$/, '')}/api/v1`;
const ORIGIN = process.env.CLIENT_ORIGIN ?? 'https://ashes.eladevz.site';
// Mật khẩu mẫu của supabase/seed.sql; tài khoản người thuê cũng được đặt mật khẩu này
const PASSWORD = process.env.DEMO_PASSWORD ?? 'ashes1234';

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const shift = (date, months, days = 0) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const CUR = `${TODAY.slice(0, 7)}-01`; // tháng này
const M1 = shift(CUR, -1); // tháng trước
const M2 = shift(CUR, -2); // hai tháng trước
const ym = (start) => start.slice(0, 7);
const on = (start, day) => `${ym(start)}-${String(day).padStart(2, '0')}`;
const key = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Client {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }

  async request(method, path, body, headers = {}) {
    for (let attempt = 0; ; attempt++) {
      const init = {
        method,
        headers: {
          Origin: ORIGIN,
          ...(this.cookies.size ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
          ...headers,
        },
      };
      if (body !== undefined) {
        init.headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(body);
      }
      const res = await fetch(API + path, init);
      for (const cookie of res.headers.getSetCookie()) {
        const pair = cookie.split(';')[0];
        const i = pair.indexOf('=');
        this.cookies.set(pair.slice(0, i), pair.slice(i + 1));
      }
      // Giới hạn tần suất của API (đăng nhập 10 lần mỗi phút): chờ rồi gửi lại
      if (res.status === 429 && attempt < 2) {
        console.log('   API đang giới hạn tần suất, chờ 60 giây...');
        await sleep(61_000);
        continue;
      }
      const text = await res.text();
      const json = text ? JSON.parse(text) : null;
      if (!res.ok) {
        throw new Error(`${this.name}: ${method} ${path} trả ${res.status} ${JSON.stringify(json?.error ?? json)}`);
      }
      return json;
    }
  }

  async login(username, password) {
    return (await this.request('POST', '/auth/login', { username, password })).data;
  }
  get(path) {
    return this.request('GET', path).then((j) => j.data);
  }
  post(path, body = {}, headers) {
    return this.request('POST', path, body, headers).then((j) => j?.data);
  }
  put(path, body) {
    return this.request('PUT', path, body).then((j) => j?.data);
  }
  patch(path, body) {
    return this.request('PATCH', path, body).then((j) => j?.data);
  }
}

const person = (fullName, dateOfBirth, gender, hometown, idNumber, extra = {}) => ({
  fullName,
  dateOfBirth,
  gender,
  hometown,
  idNumber,
  ...extra,
});
const readings = (e, w) => [
  { meterType: 'ELECTRICITY', reading: e },
  { meterType: 'WATER', reading: w },
];

async function main() {
  console.log(`API: ${API}`);
  console.log(`Hôm nay: ${TODAY}; các kỳ: ${ym(M2)}, ${ym(M1)}, ${ym(CUR)}`);

  const admin = new Client('quantri01');
  const owner = new Client('chunha01');
  const manager = new Client('quanly01');
  const accountant = new Client('ketoan01');
  await manager.login('quanly01', PASSWORD);

  const existing = await manager.request('GET', '/rooms?pageSize=1');
  if (existing.meta.totalItems > 0) {
    throw new Error(
      `CSDL đã có ${existing.meta.totalItems} phòng. Script chỉ chạy trên CSDL mới để không lẫn với dữ liệu đang dùng.`,
    );
  }
  await admin.login('quantri01', PASSWORD);
  await owner.login('chunha01', PASSWORD);
  await accountant.login('ketoan01', PASSWORD);

  console.log('1. Bảng giá, lịch thu mặc định');
  const priceFrom = shift(CUR, -6);
  const chargeType = (body) => owner.post('/charge-types', body);
  const elec = await chargeType({ name: 'Điện', calculationMethod: 'METER', meterType: 'ELECTRICITY', initialPrice: { unitPrice: 3500, effectiveFrom: priceFrom } });
  const water = await chargeType({ name: 'Nước', calculationMethod: 'METER', meterType: 'WATER', initialPrice: { unitPrice: 25000, effectiveFrom: priceFrom } });
  await chargeType({ name: 'Vệ sinh', calculationMethod: 'PER_PERSON', initialPrice: { unitPrice: 30000, effectiveFrom: priceFrom } });
  const internet = await chargeType({ name: 'Internet', calculationMethod: 'PER_ROOM', isMandatory: false, initialPrice: { unitPrice: 100000, effectiveFrom: priceFrom } });
  const bike = await chargeType({ name: 'Gửi xe máy', calculationMethod: 'PER_VEHICLE', initialPrice: { unitPrice: 100000, effectiveFrom: priceFrom } });
  // Lịch sử đơn giá: điện tăng từ tháng trước (đã dùng), nước tăng từ tháng sau (chưa dùng, xóa được)
  await owner.post(`/charge-types/${elec.id}/prices`, { unitPrice: 3800, effectiveFrom: M1 });
  await owner.post(`/charge-types/${water.id}/prices`, { unitPrice: 28000, effectiveFrom: shift(CUR, 1) });
  await accountant.put('/billing-settings', { defaultBillingDay: 5, defaultPaymentTermDays: 10 });

  console.log('2. Phòng');
  const rooms = {};
  for (const [code, floor, areaM2, listedPrice, note] of [
    ['P101', 1, 25, 3000000, 'Phòng góc, cửa sổ hướng đông'],
    ['P102', 1, 25, 3000000],
    ['P103', 1, 28, 3200000, 'Đang sửa điều hòa'],
    ['P104', 1, 20, 2500000],
    ['P201', 2, 30, 3500000, 'Có ban công'],
    ['P202', 2, 30, 3500000],
    ['P203', 2, 25, 3000000],
    ['P301', 3, 35, 4000000],
    ['P302', 3, 35, 4000000],
    ['P303', 3, 20, 2500000],
  ]) {
    rooms[code] = (await manager.post('/rooms', { code, floor, areaM2, listedPrice, ...(note ? { note } : {}) })).id;
  }
  await manager.patch(`/rooms/${rooms.P103}`, { isUnderMaintenance: true });

  console.log('3. Hợp đồng, tài khoản người thuê');
  const contract = async (code, startDate, rent, init, primaryTenant, extra) => {
    const data = await manager.post(
      '/contracts',
      {
        roomId: rooms[code],
        contractNumber: `HDG-${code}-${startDate.slice(0, 4)}`,
        signedOn: shift(startDate, 0, -5) > TODAY ? TODAY : shift(startDate, 0, -5),
        startDate,
        endDate: shift(startDate, 12, -1),
        monthlyRent: rent,
        deposit: rent,
        initialReadings: init,
        primaryTenant,
        tenantUsername: `nguoithue_${code.toLowerCase()}`,
        ...extra,
      },
      { 'Idempotency-Key': key() },
    );
    return { ...data.contract, temporaryPassword: data.tenantAccount.temporaryPassword };
  };
  const c101 = await contract('P101', M2, 3000000, readings(1200, 300),
    person('Nguyễn Văn An', '1998-05-10', 'MALE', 'Hà Nội', '001098000001', { phone: '0901234567' }), {
      additionalOccupants: [person('Lê Văn Cường', '1999-08-20', 'MALE', 'Nam Định', '036099000002', { phone: '0907654321', relationshipToPrimary: 'Bạn cùng phòng' })],
      services: [{ chargeTypeId: bike.id, quantity: 1 }, { chargeTypeId: internet.id, quantity: 1 }],
    });
  const c102 = await contract('P102', on(M2, 15), 3000000, readings(800, 150),
    person('Trần Thị Bình', '2000-02-02', 'FEMALE', 'Hải Phòng', '031200000003', { phone: '0912000003' }), {
      additionalOccupants: [person('Trần Văn Bảo', '2003-07-07', 'MALE', 'Hải Phòng', '031203000004', { relationshipToPrimary: 'Em trai' })],
    });
  const c201 = await contract('P201', M2, 3500000, readings(2000, 500),
    person('Phạm Minh Châu', '1990-03-15', 'MALE', 'Thanh Hóa', '038090000005', { phone: '0913000005' }), {
      additionalOccupants: [
        person('Nguyễn Thị Diệp', '1992-09-09', 'FEMALE', 'Thanh Hóa', '038192000006', { relationshipToPrimary: 'Vợ' }),
        person('Phạm Minh Đức', '2008-06-01', 'MALE', 'Thanh Hóa', '038208000007', { relationshipToPrimary: 'Con' }),
      ],
      services: [{ chargeTypeId: bike.id, quantity: 2 }],
    });
  const c202 = await contract('P202', M2, 3400000, readings(1500, 420),
    person('Hoàng Thị Dung', '1996-11-20', 'FEMALE', 'Nghệ An', '040196000008', { phone: '0914000008' }), {
      services: [{ chargeTypeId: internet.id, quantity: 1 }],
    });
  const c301 = await contract('P301', M2, 4000000, readings(3000, 700),
    person('Võ Văn Em', '1994-01-25', 'MALE', 'Bình Định', '052094000009', { phone: '0915000009' }), {
      additionalOccupants: [person('Đặng Thị Phương', '1995-04-04', 'FEMALE', 'Bình Định', '052195000010', { relationshipToPrimary: 'Bạn' })],
    });
  // Hợp đồng sắp hiệu lực; người thuê giữ mật khẩu tạm để thử đổi mật khẩu lần đầu
  const c302 = await contract('P302', shift(TODAY, 0, 7), 4000000, readings(100, 20),
    person('Bùi Thị Giang', '2001-12-12', 'FEMALE', 'Quảng Ninh', '022201000011', { phone: '0916000011' }));

  const tenants = {};
  for (const [code, c] of Object.entries({ P101: c101, P102: c102, P201: c201, P202: c202, P301: c301 })) {
    const client = new Client(`nguoithue_${code.toLowerCase()}`);
    await client.login(client.name, c.temporaryPassword);
    await client.post('/auth/change-password', { currentPassword: c.temporaryPassword, newPassword: PASSWORD });
    tenants[code] = client;
  }
  const occ = (c, fullName) => c.occupants.find((o) => o.fullName === fullName).id;

  console.log('4. Người ở: tạm trú, người rời đi, người mới vào');
  for (const id of [c101.primaryTenant.occupantId, occ(c101, 'Lê Văn Cường'), c201.primaryTenant.occupantId, occ(c201, 'Nguyễn Thị Diệp'), c202.primaryTenant.occupantId]) {
    await manager.patch(`/occupants/${id}`, { residenceRegistrationStatus: 'REGISTERED' });
  }
  await manager.post(`/occupants/${occ(c102, 'Trần Văn Bảo')}/move-out`, { moveOutDate: on(M1, 20) });
  await manager.post(`/rooms/${rooms.P202}/occupants`, {
    ...person('Lý Thị Hoa', '1999-10-10', 'FEMALE', 'Hà Nam', '035199000012', { relationshipToPrimary: 'Bạn' }),
    moveInDate: TODAY,
  });

  console.log('5. Kỳ hóa đơn hai tháng trước và tháng trước');
  const meter = (period, rows) =>
    manager.put('/meter-readings', {
      period,
      items: rows.flatMap(([code, e, w]) => [
        ...(e === undefined ? [] : [{ roomId: rooms[code], meterType: 'ELECTRICITY', currentReading: e }]),
        ...(w === undefined ? [] : [{ roomId: rooms[code], meterType: 'WATER', currentReading: w }]),
      ]),
    });
  const issue = async (periodId, roomIds) => {
    const res = await manager.post(`/billing-periods/${periodId}/issue`, roomIds ? { roomIds } : {}, { 'Idempotency-Key': key() });
    return Object.fromEntries(res.issued.map((i) => [i.roomCode, i]));
  };
  const pay = (invoice, amount, method, payerOccupantId, paidOn) =>
    accountant.post(
      '/payments',
      { invoiceId: invoice.id, amount, method, payerOccupantId, paidOn, ...(method === 'BANK_TRANSFER' ? { referenceCode: `FT${Math.floor(Math.random() * 1e8)}` } : {}) },
      { 'Idempotency-Key': key() },
    );

  const p2 = await accountant.post('/billing-periods', { period: ym(M2) });
  await meter(ym(M2), [['P101', 1320, 308], ['P102', 860, 154], ['P201', 2210, 514], ['P202', 1610, 426], ['P301', 3150, 709]]);
  const inv2 = await issue(p2.id);
  for (const [code, c] of [['P101', c101], ['P102', c102], ['P201', c201], ['P202', c202], ['P301', c301]]) {
    await pay(inv2[code], inv2[code].totalAmount, code === 'P201' ? 'BANK_TRANSFER' : 'CASH', c.primaryTenant.occupantId, on(M2, 12));
  }

  const p1 = await accountant.post('/billing-periods', { period: ym(M1) });
  await manager.post(`/billing-periods/${p1.id}/extra-charges`, { roomId: rooms.P201, description: 'Thay vòi sen', amount: 180000 });
  await meter(ym(M1), [['P101', 1455, 317], ['P102', 985, 161], ['P201', 2400, 527], ['P202', 1700, 431], ['P301', 3290, 718]]);
  const inv1 = await issue(p1.id);
  await pay(inv1.P101, inv1.P101.totalAmount, 'BANK_TRANSFER', c101.primaryTenant.occupantId, on(M1, 10));
  await pay(inv1.P102, 1500000, 'CASH', c102.primaryTenant.occupantId, on(M1, 14));
  const pay201 = await pay(inv1.P201, inv1.P201.totalAmount, 'CASH', c201.primaryTenant.occupantId, on(M1, 11));
  // P202 và P301 chưa trả tháng trước: quá hạn

  console.log('6. Phiếu điều chỉnh, yêu cầu hủy thanh toán');
  const adj = await accountant.post(`/invoices/${inv1.P202.id}/adjustments`, { amount: -100000, reason: 'Giảm do mất nước 2 ngày' });
  await owner.post(`/adjustments/${adj.id}/approve`, { note: 'Đồng ý' });
  await accountant.post(`/invoices/${inv1.P102.id}/adjustments`, { amount: 50000, reason: 'Thu thêm phí sửa khóa cửa' });
  await accountant.post(`/payments/${pay201.payment.id}/cancellation-requests`, { reason: 'Ghi nhầm hình thức, khách chuyển khoản' });

  console.log('7. Yêu cầu của người thuê');
  await tenants.P101.post('/me/requests', { type: 'MAINTENANCE', title: 'Bóng đèn nhà tắm bị hỏng', description: 'Đèn chập chờn từ tối qua' });
  await tenants.P101.post('/me/requests', {
    type: 'OCCUPANT_CHANGE',
    title: 'Đăng ký thêm người ở',
    description: 'Bạn em chuyển đến ở cùng từ đầu tháng sau',
    occupantChange: { action: 'ADD', proposedData: person('Ngô Thị Lan', '2000-05-05', 'FEMALE', 'Hưng Yên', '033200000013', { relationshipToPrimary: 'Bạn' }) },
  });
  await tenants.P202.post('/me/requests', {
    type: 'OCCUPANT_CHANGE',
    title: 'Cập nhật số điện thoại',
    occupantChange: { action: 'UPDATE', occupantId: c202.primaryTenant.occupantId, proposedData: { phone: '0914999008' } },
  });
  const leak = await tenants.P201.post('/me/requests', { type: 'MAINTENANCE', title: 'Vòi nước bồn rửa bị rò', description: 'Nước rỉ xuống tủ bếp' });
  await manager.patch(`/requests/${leak.id}/status`, { status: 'IN_PROGRESS', responseNote: 'Thợ sẽ qua trong tuần này' });
  const stuckWindow = await tenants.P102.post('/me/requests', { type: 'MAINTENANCE', title: 'Cửa sổ bị kẹt', description: 'Không đóng được cửa sổ phòng ngủ' });
  await manager.patch(`/requests/${stuckWindow.id}/status`, { status: 'IN_PROGRESS' });
  await manager.patch(`/requests/${stuckWindow.id}/status`, { status: 'DONE', responseNote: 'Đã thay bản lề' });

  console.log('8. Thanh lý hợp đồng P301 hôm nay, cấn trừ tiền cọc');
  await manager.post(
    `/contracts/${c301.id}/end`,
    {
      endedOn: TODAY,
      finalReadings: readings(3360, 722),
      extraCharges: [{ description: 'Vệ sinh phòng khi trả', amount: 100000 }],
      applyDeposit: true,
      endNote: 'Trả phòng trước hạn theo thỏa thuận',
    },
    { 'Idempotency-Key': key() },
  );

  console.log('9. Kỳ hóa đơn tháng này: phát hành một phần');
  const p0 = await accountant.post('/billing-periods', { period: ym(CUR), billingDate: TODAY, dueDate: shift(TODAY, 0, 3) });
  await manager.post(`/billing-periods/${p0.id}/extra-charges`, { roomId: rooms.P101, description: 'Sửa vòi nước', amount: 150000 });
  // P202 thiếu chỉ số nước: xem trước báo SKIPPED; P102 đủ chỉ số nhưng chưa phát hành
  await meter(ym(CUR), [['P101', 1580, 325], ['P102', 1090, 168], ['P201', 2610, 540], ['P202', 1795]]);
  const inv0 = await issue(p0.id, [rooms.P101, rooms.P201]);
  await pay(inv0.P201, 2000000, 'CASH', c201.primaryTenant.occupantId, TODAY);

  console.log('10. Khoản chi, tài khoản nhân viên đã nghỉ');
  const category = async (name) => (await owner.post('/expense-categories', { name })).id;
  const repair = await category('Sửa chữa');
  const shared = await category('Điện nước khu chung');
  const cleaning = await category('Vệ sinh');
  for (const [spentOn, categoryId, amount, description] of [
    [on(M2, 8), repair, 800000, 'Sửa máy bơm nước'],
    [on(M2, 25), shared, 420000, 'Tiền điện hành lang'],
    [on(M1, 6), cleaning, 300000, 'Thuê vệ sinh cầu thang'],
    [on(M1, 25), shared, 450000, 'Tiền điện hành lang'],
    [TODAY, repair, 200000, 'Thay bóng đèn hành lang'],
  ]) {
    await accountant.post('/expenses', { spentOn, categoryId, amount, description });
  }
  // Đặt mật khẩu chung trước khi khóa để đăng nhập đúng mật khẩu thì thấy thông báo bị khóa
  const former = await admin.post('/users', { username: 'ketoan_cu', fullName: 'Nguyễn Thị Hằng', roles: ['ACCOUNTANT'] });
  const formerClient = new Client('ketoan_cu');
  await formerClient.login('ketoan_cu', former.temporaryPassword);
  await formerClient.post('/auth/change-password', { currentPassword: former.temporaryPassword, newPassword: PASSWORD });
  await admin.post(`/users/${former.user.id}/lock`, { reason: 'Đã nghỉ việc' });

  console.log(`
Xong. Mật khẩu chung: ${PASSWORD}
  Nhân viên : quantri01, chunha01, quanly01, ketoan01, chuquanly01 (ketoan_cu đã khóa)
  Người thuê: nguoithue_p101, nguoithue_p102, nguoithue_p201, nguoithue_p202
              nguoithue_p301 (hợp đồng đã thanh lý, chỉ đọc 30 ngày)
              nguoithue_p302 (hợp đồng sắp hiệu lực, mật khẩu tạm: ${c302.temporaryPassword})`);
}

main().catch((error) => {
  console.error(`\nLỗi: ${error.message}`);
  process.exit(1);
});
