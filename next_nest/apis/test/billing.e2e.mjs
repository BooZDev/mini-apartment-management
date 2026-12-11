// Kiểm thử đầu cuối phần chỉ số, hóa đơn, thanh toán, điều chỉnh, báo cáo, cổng người thuê, yêu cầu, thanh lý.
// Chạy sau api.e2e.mjs trên cùng CSDL (dùng bảng giá, thiết lập lịch thu do kịch bản đó tạo).
import { addDays, addMonths, check, Client, code, finish, hasDetail, TODAY } from './e2e-client.mjs';

const CUR = TODAY.slice(0, 7);
const CUR_START = `${CUR}-01`;
const PREV_START = addMonths(CUR_START, -1);
const PREV = PREV_START.slice(0, 7);
const NEXT_START = addMonths(CUR_START, 1);
const lastDay = (start) => addDays(addMonths(start, 1), -1);
const dim = (start) => Number(lastDay(start).slice(8));
const prorate = (q, price, dc, days) => Math.floor((2 * q * price * dc + days) / (2 * days));
const roundTotal = (s) => Math.floor((s + 500) / 1000) * 1000;
const key = () => crypto.randomUUID();
const vnDueDate = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const person = (fullName, idNumber, extra = {}) => ({
  fullName,
  dateOfBirth: '1995-01-01',
  hometown: 'Hà Nội',
  idNumber,
  ...extra,
});

async function main() {
  const manager = new Client('manager');
  const owner = new Client('owner');
  const accountant = new Client('accountant');
  const dual = new Client('dual');
  await manager.login('quanly01', 'Abc@12345');
  await owner.login('chunha01', 'Abc@12345');
  await accountant.login('ketoan01', 'Abc@12345');
  let r = await dual.login('ketoan02', 'MatKhau2026');
  check('Đăng nhập ketoan02 (ACCOUNTANT + MANAGER)', r.status === 200, r.body);

  console.log('== Dữ liệu nền');
  const types = (await owner.get('/charge-types')).body.data;
  const wifi = types.find((t) => t.name === 'Wifi').id;
  const bike = types.find((t) => t.calculationMethod === 'PER_VEHICLE').id;
  const room = async (code) => (await manager.post('/rooms', { code, floor: 1, areaM2: 20, listedPrice: 3000000 })).body.data.id;
  const b101 = await room('B101');
  const b102 = await room('B102');
  const b103 = await room('B103');
  const readings = (e, w) => [{ meterType: 'ELECTRICITY', reading: e }, { meterType: 'WATER', reading: w }];
  const contract = (roomId, startDate, primary, extra) => ({
    roomId,
    signedOn: addDays(PREV_START, -5),
    startDate,
    endDate: addDays(addMonths(startDate, 12), -1),
    monthlyRent: 3000000,
    deposit: 3000000,
    primaryTenant: primary,
    ...extra,
  });
  r = await manager.post('/contracts', contract(b101, PREV_START, person('Hoàng Văn K', '079000000011'), {
    initialReadings: readings(1200, 40),
    additionalOccupants: [person('Lý Thị M', '079000000012', { relationshipToPrimary: 'Vợ' })],
    services: [{ chargeTypeId: wifi, quantity: 1 }, { chargeTypeId: bike, quantity: 1 }],
    tenantUsername: 'b101.tenant',
  }));
  check('Hợp đồng B101 bắt đầu đầu tháng trước', r.status === 201, r.body);
  const k1 = r.body.data.contract;
  const k1Temp = r.body.data.tenantAccount.temporaryPassword;
  check('CTR-02 chu kỳ mặc định 1 tháng: không có hóa đơn tiền phòng riêng', r.body.data.rentCycleInvoice === null && k1.rentCycleMonths === 1 && k1.currentRentCycleMonths === 1, r.body.data);
  const k2Start = `${PREV}-20`;
  r = await manager.post('/contracts', contract(b102, k2Start, person('Đinh Văn N', '079000000021'), {
    initialReadings: readings(500, 30),
    tenantUsername: 'b102.tenant',
  }));
  const k2 = r.body.data.contract;

  console.log('== BIL-02, BIL-08 Lên lịch kỳ thu');
  r = await manager.post('/billing-periods', { period: PREV });
  check('BIL-02 MANAGER: 403', r.status === 403, r.body);
  r = await accountant.post('/billing-periods', { period: PREV, billingDate: `${PREV}-10`, dueDate: `${PREV}-05` });
  check('BIL-02 hạn trước ngày thu: 400 DUE_BEFORE_BILLING', r.status === 400 && hasDetail(r, 'dueDate', 'DUE_BEFORE_BILLING'), r.body);
  r = await accountant.post('/billing-periods', { period: PREV });
  check('BIL-02 mặc định theo thiết lập (ngày 5, +7 ngày)', r.status === 201 && r.body.data.billingDate === `${PREV}-05` && r.body.data.dueDate === `${PREV}-12`, r.body);
  const periodId = r.body.data.id;
  r = await accountant.post('/billing-periods', { period: PREV });
  check('BIL-02 trùng kỳ: 409 PERIOD_ALREADY_EXISTS', r.status === 409 && code(r) === 'PERIOD_ALREADY_EXISTS', r.body);
  r = await accountant.patch(`/billing-periods/${periodId}`, { dueDate: addDays(TODAY, 20) });
  check('BIL-08 sửa hạn thanh toán', r.status === 200 && r.body.data.dueDate === addDays(TODAY, 20) && r.body.data.eligibleRoomCount >= 2, r.body);
  r = await owner.get('/billing-periods');
  check('BIL-01 danh sách kỳ', r.status === 200 && r.body.data[0].period >= PREV, r.body);

  console.log('== MTR Chỉ số');
  r = await manager.get(`/meter-readings?period=${PREV}`);
  const rowsB101 = r.body.data.filter((x) => x.roomCode === 'B101');
  check('MTR-01 kỳ đầu của hợp đồng: chỉ số cũ là chỉ số bàn giao', r.status === 200 && rowsB101.length === 2 && rowsB101.find((x) => x.meterType === 'ELECTRICITY').previousReading === 1200 && rowsB101.every((x) => x.currentReading === null), r.body);
  r = await manager.put('/meter-readings', { period: CUR, items: [{ roomId: b101, meterType: 'ELECTRICITY', currentReading: 1300 }] });
  check('MTR-02 kỳ chưa lên lịch: 404 PERIOD_NOT_FOUND', r.status === 404 && code(r) === 'PERIOD_NOT_FOUND', r.body);
  r = await manager.put('/meter-readings', { period: PREV, items: [{ roomId: b103, meterType: 'ELECTRICITY', currentReading: 10 }] });
  check('MTR-02 phòng không có hợp đồng: 409 ROOM_NOT_OCCUPIED', r.status === 409 && code(r) === 'ROOM_NOT_OCCUPIED', r.body);
  r = await manager.put('/meter-readings', {
    period: PREV,
    items: [
      { roomId: b101, meterType: 'ELECTRICITY', currentReading: 1350 },
      { roomId: b101, meterType: 'WATER', currentReading: 39 },
    ],
  });
  check('MTR-02 chỉ số giảm: 400 READING_DECREASED, không lưu dòng nào', r.status === 400 && hasDetail(r, 'items[1].currentReading', 'READING_DECREASED'), r.body);
  r = await manager.get(`/meter-readings?period=${PREV}&missingOnly=true`);
  check('Không dòng nào được lưu khi có lỗi', r.body.data.filter((x) => x.roomCode === 'B101').length === 2, r.body);
  r = await manager.put('/meter-readings', {
    period: PREV,
    items: [
      { roomId: b101, meterType: 'ELECTRICITY', currentReading: 1350 },
      { roomId: b101, meterType: 'WATER', currentReading: 48 },
    ],
  });
  check('MTR-02 ghi chỉ số B101', r.status === 200 && r.body.data.length === 2 && r.body.data.find((x) => x.meterType === 'ELECTRICITY').consumption === 150, r.body);

  console.log('== BIL-06, BIL-04 Khoản phát sinh, xem trước');
  r = await manager.post(`/billing-periods/${periodId}/extra-charges`, { roomId: b103, description: 'Sửa khóa', amount: 50000 });
  check('BIL-06 phòng không có hợp đồng: 409 ROOM_NOT_OCCUPIED', r.status === 409 && code(r) === 'ROOM_NOT_OCCUPIED', r.body);
  r = await manager.post(`/billing-periods/${periodId}/extra-charges`, { roomId: b101, description: 'Sửa vòi nước', amount: 150000 });
  check('BIL-06 thêm khoản phát sinh', r.status === 201 && r.body.data.amount === 150000, r.body);
  const extraVoiNuoc = r.body?.data;
  r = await manager.post(`/billing-periods/${periodId}/extra-charges`, { roomId: b101, description: 'Nhầm', amount: 1 });
  r = await manager.del(`/billing-periods/${periodId}/extra-charges/${r.body.data.id}`);
  check('BIL-07 xóa khoản phát sinh chưa phát hành: 204', r.status === 204, r.body);

  r = await manager.get(`/billing-periods/${periodId}/preview`);
  const pB101 = r.body.data.rooms.find((x) => x.roomCode === 'B101');
  const manualB101 = pB101?.lines.find((l) => l.calculationMethod === 'MANUAL' && l.description === 'Sửa vòi nước');
  check('BIL-04 dòng khoản phát sinh có extraChargeId để xóa (BIL-07)', manualB101?.extraChargeId === extraVoiNuoc?.id && pB101.lines.filter((l) => l.calculationMethod !== 'MANUAL').every((l) => !('extraChargeId' in l)), pB101?.lines);
  const pB102 = r.body.data.rooms.find((x) => x.roomCode === 'B102');
  check('BIL-04 B102 thiếu chỉ số: SKIPPED MISSING_METER_READING', pB102?.status === 'SKIPPED' && pB102.skipReasons.includes('MISSING_METER_READING') && pB102.missingItems.includes('Chỉ số điện'), pB102);
  const expectB101 = 3000000 + 150 * 3456 + 8 * 25000 + 100000 + 2 * 30000 + 100000 + 150000;
  check('BIL-04 B101 READY, đủ 7 dòng, tổng làm tròn 1.000 đ', pB101?.status === 'READY' && pB101.lines.length === 7 && pB101.subtotal === expectB101 && pB101.totalAmount === roundTotal(expectB101), pB101);
  check('BIL-04 thứ tự dòng: tiền phòng, điện, nước, wifi, vệ sinh, xe, phát sinh', pB101?.lines.map((l) => l.calculationMethod).join() === 'CONTRACT_RENT,METER,METER,PER_ROOM,PER_PERSON,PER_VEHICLE,MANUAL', pB101?.lines);

  await manager.put('/meter-readings', {
    period: PREV,
    items: [
      { roomId: b102, meterType: 'ELECTRICITY', currentReading: 560 },
      { roomId: b102, meterType: 'WATER', currentReading: 33 },
    ],
  });
  r = await manager.get(`/billing-periods/${periodId}/preview`);
  const p2 = r.body.data.rooms.find((x) => x.roomCode === 'B102');
  const dc = dim(PREV_START) - 20 + 1;
  const expectB102 = prorate(1, 3000000, dc, dim(PREV_START)) + 60 * 3456 + 3 * 25000 + prorate(1, 30000, dc, dim(PREV_START));
  check('BIL-04 tháng đầu của hợp đồng tính theo ngày (tiền phòng, vệ sinh), điện nước không chia', p2?.status === 'READY' && p2.subtotal === expectB102 && p2.lines[0].daysCharged === dc && p2.lines[0].daysInPeriod === dim(PREV_START) && p2.lines[1].daysCharged === null, p2);

  console.log('== BIL-05 Phát hành');
  const issueKey = key();
  r = await manager.post(`/billing-periods/${periodId}/issue`, {}, { 'Idempotency-Key': issueKey });
  const issued = r.body?.data?.issued ?? [];
  check('BIL-05 phát hành B101, B102', r.status === 200 && ['B101', 'B102'].every((c) => issued.some((i) => i.roomCode === c)), r.body);
  const inv1 = issued.find((i) => i.roomCode === 'B101');
  const inv2 = issued.find((i) => i.roomCode === 'B102');
  check('Mã hóa đơn HD-YYYYMM-<phòng>, UNPAID', inv1?.code === `HD-${PREV.replace('-', '')}-B101` && inv1.status === 'UNPAID' && inv1.totalAmount === roundTotal(expectB101), inv1);
  r = await manager.post(`/billing-periods/${periodId}/issue`, {}, { 'Idempotency-Key': issueKey });
  check('BIL-05 gửi lặp cùng khóa: trả lại kết quả cũ', r.status === 200 && r.body.data.issued.length === issued.length, r.body);
  r = await manager.post(`/billing-periods/${periodId}/issue`, { roomIds: [b101] });
  check('BIL-05 phát hành lại: skipped ALREADY_ISSUED', r.status === 200 && r.body.data.issued.length === 0 && r.body.data.skipped[0]?.reason === 'ALREADY_ISSUED', r.body);
  r = await manager.put('/meter-readings', { period: PREV, items: [{ roomId: b101, meterType: 'ELECTRICITY', currentReading: 1360 }] });
  check('MTR-02 sau phát hành: 409 METER_READING_LOCKED', r.status === 409 && code(r) === 'METER_READING_LOCKED', r.body);
  r = await manager.post(`/billing-periods/${periodId}/extra-charges`, { roomId: b101, description: 'Muộn', amount: 1000 });
  check('BIL-06 sau phát hành: 409 PERIOD_ALREADY_ISSUED', r.status === 409 && code(r) === 'PERIOD_ALREADY_ISSUED', r.body);
  r = await accountant.patch(`/billing-periods/${periodId}`, { dueDate: addDays(TODAY, 30) });
  check('BIL-08 sau phát hành: 409 PERIOD_ALREADY_ISSUED', r.status === 409 && code(r) === 'PERIOD_ALREADY_ISSUED', r.body);
  r = await owner.get(`/charge-types/${types.find((t) => t.meterType === 'ELECTRICITY').id}/prices`);
  check('Đơn giá đã dùng được đánh dấu isUsed', r.body.data.some((p) => p.isUsed), r.body);

  console.log('== INV Hóa đơn');
  r = await accountant.get(`/invoices?period=${PREV}&status=UNPAID`);
  check('INV-01 lọc kỳ, trạng thái', r.status === 200 && r.body.data.length >= 2, r.body);
  r = await owner.get(`/invoices/${inv1.id}`);
  check('INV-02 chi tiết có dòng đã chụp, chỉ số cũ mới', r.status === 200 && r.body.data.lines.length === 7 && r.body.data.lines[1].previousReading === 1200 && r.body.data.lines[1].currentReading === 1350, r.body);

  console.log('== PAY Thanh toán');
  const payBody = { invoiceId: inv1.id, amount: 2000000, method: 'CASH', payerOccupantId: k1.primaryTenant.occupantId, paidOn: TODAY };
  r = await accountant.post('/payments', payBody);
  check('PAY-01 thiếu Idempotency-Key: 400 IDEMPOTENCY_KEY_REQUIRED', r.status === 400 && code(r) === 'IDEMPOTENCY_KEY_REQUIRED', r.body);
  r = await accountant.post('/payments', { invoiceId: inv1.id, amount: 1, method: 'CASH', paidOn: TODAY }, { 'Idempotency-Key': key() });
  check('PAY-01 thiếu người nộp: "Vui lòng nhập khoản nộp hợp lí!"', r.status === 400 && r.body.error.message === 'Vui lòng nhập khoản nộp hợp lí!', r.body);
  r = await accountant.post('/payments', { ...payBody, invoiceId: undefined }, { 'Idempotency-Key': key() });
  check('PAY-01 thiếu hóa đơn: "Vui lòng nhập khoản nộp hợp lí!"', r.status === 400 && r.body.error.message === 'Vui lòng nhập khoản nộp hợp lí!', r.body);
  r = await accountant.post('/payments', { ...payBody, paidOn: addDays(TODAY, 1) }, { 'Idempotency-Key': key() });
  check('PAY-01 ngày nộp sau hôm nay: DATE_IN_FUTURE', r.status === 400 && hasDetail(r, 'paidOn', 'DATE_IN_FUTURE'), r.body);
  r = await accountant.post('/payments', { ...payBody, amount: 99999999 }, { 'Idempotency-Key': key() });
  check('PAY-01 vượt số còn nợ: 409 AMOUNT_EXCEEDS_BALANCE kèm số còn nợ', r.status === 409 && code(r) === 'AMOUNT_EXCEEDS_BALANCE' && r.body.error.details[0].balance === inv1.totalAmount, r.body);
  r = await accountant.post('/payments', { ...payBody, payerOccupantId: k2.primaryTenant.occupantId }, { 'Idempotency-Key': key() });
  check('PAY-01 người nộp không thuộc phòng: 400', r.status === 400 && hasDetail(r, 'payerOccupantId'), r.body);
  r = await manager.post('/payments', payBody, { 'Idempotency-Key': key() });
  check('PAY-01 MANAGER: 403', r.status === 403, r.body);
  const payKey = key();
  r = await accountant.post('/payments', payBody, { 'Idempotency-Key': payKey });
  check('PAY-01 nộp một phần: 201 PARTIALLY_PAID', r.status === 201 && r.body.data.invoice.status === 'PARTIALLY_PAID' && r.body.data.invoice.balance === inv1.totalAmount - 2000000, r.body);
  const pay1 = r.body.data.payment;
  check('Số biên lai BL-YYYYMM-0001', /^BL-\d{6}-0001$/.test(pay1.receiptNumber) && pay1.payer.name === 'Hoàng Văn K', pay1);
  r = await accountant.post('/payments', payBody, { 'Idempotency-Key': payKey });
  check('PAY-01 gửi lặp: trả lại đúng thanh toán cũ', r.status === 201 && r.body.data.payment.id === pay1.id, r.body);
  r = await accountant.post('/payments', { ...payBody, amount: 1000 }, { 'Idempotency-Key': payKey });
  check('PAY-01 cùng khóa khác nội dung: 409 IDEMPOTENCY_KEY_REUSED', r.status === 409 && code(r) === 'IDEMPOTENCY_KEY_REUSED', r.body);
  r = await accountant.post('/payments', { invoiceId: inv1.id, amount: inv1.totalAmount - 2000000, method: 'BANK_TRANSFER', referenceCode: 'FT123', payerName: 'Người khác', paidOn: TODAY }, { 'Idempotency-Key': key() });
  check('PAY-01 trả nốt: PAID', r.status === 201 && r.body.data.invoice.status === 'PAID' && r.body.data.invoice.balance === 0, r.body);
  const pay2 = r.body.data.payment;
  r = await accountant.post('/payments', { ...payBody, amount: 1000 }, { 'Idempotency-Key': key() });
  check('PAY-01 hóa đơn đã trả đủ: 409 INVOICE_ALREADY_PAID', r.status === 409 && code(r) === 'INVOICE_ALREADY_PAID', r.body);
  r = await manager.get(`/payments/${pay2.id}/receipt`);
  check('PAY-04 biên lai: đã trả tính đến lần này, còn nợ sau', r.status === 200 && r.body.data.paidToDate === inv1.totalAmount && r.body.data.balanceAfter === 0 && r.body.data.buildingName === 'ASHES', r.body);
  r = await accountant.get(`/payments/${pay1.id}/receipt`);
  check('PAY-04 biên lai lần nộp đầu giữ số dư sau lần nộp đầu', r.status === 200 && r.body.data.receiptNumber === pay1.receiptNumber && r.body.data.amount === pay1.amount && r.body.data.paidToDate === pay1.amount && r.body.data.balanceAfter === inv1.totalAmount - pay1.amount, r.body);
  r = await owner.get(`/payments?invoiceId=${inv1.id}`);
  check('PAY-02 danh sách theo hóa đơn', r.status === 200 && r.body.data.length === 2, r.body);

  console.log('== ADJ Phiếu điều chỉnh');
  // Thông báo phiếu cần duyệt của một tài khoản nhân viên
  const approvalNotes = async (c, relatedId) =>
    ((await c.get('/notifications?pageSize=100')).body.data ?? []).filter((n) => n.relatedId === relatedId);
  r = await accountant.post(`/invoices/${inv1.id}/adjustments`, { amount: -(inv1.totalAmount + 1000), reason: 'Giảm vượt tổng hóa đơn' });
  check('ADJ-01 giảm vượt tổng phải trả: 409 ADJUSTMENT_EXCEEDS_TOTAL', r.status === 409 && code(r) === 'ADJUSTMENT_EXCEEDS_TOTAL', r.body);
  r = await accountant.post(`/invoices/${inv2.id}/adjustments`, { amount: -200000, reason: 'Ab' });
  check('ADJ-01 lý do dưới 5 ký tự: 400', r.status === 400 && hasDetail(r, 'reason'), r.body);
  r = await accountant.post(`/invoices/${inv2.id}/adjustments`, { amount: -200000, reason: 'Giảm do mất điện 3 ngày' });
  check('ADJ-01 lập phiếu: PENDING, chưa ảnh hưởng số còn nợ', r.status === 201 && r.body.data.status === 'PENDING', r.body);
  const adj1 = r.body.data;
  let notes = await approvalNotes(manager, adj1.id);
  check('Thông báo Quản lý: phiếu điều chỉnh chờ duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_REQUESTED' && notes[0].relatedType === 'ADJUSTMENT' && notes[0].title.includes(inv2.code), notes);
  check('Chủ nhà cũng được báo, người lập thì không', (await approvalNotes(owner, adj1.id)).length === 1 && (await approvalNotes(accountant, adj1.id)).length === 0);
  r = await accountant.get(`/invoices/${inv2.id}`);
  check('Số phải trả chưa đổi', r.body.data.amountDue === inv2.totalAmount, r.body);
  r = await accountant.post(`/adjustments/${adj1.id}/approve`);
  check('ADJ-03 ACCOUNTANT duyệt: 403', r.status === 403, r.body);
  r = await manager.post(`/adjustments/${adj1.id}/approve`, { note: 'Đồng ý' });
  check('ADJ-03 duyệt: APPROVED, số phải trả giảm ngay', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  notes = await approvalNotes(accountant, adj1.id);
  check('Thông báo người lập: phiếu điều chỉnh đã được duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_DECIDED' && notes[0].title.endsWith('đã được duyệt') && notes[0].message.includes('Đồng ý'), notes);
  r = await accountant.get(`/invoices/${inv2.id}`);
  check('Hóa đơn tính lại: adjustmentTotal -200.000', r.body.data.adjustmentTotal === -200000 && r.body.data.amountDue === inv2.totalAmount - 200000 && r.body.data.balance === inv2.totalAmount - 200000, r.body);
  r = await manager.post(`/adjustments/${adj1.id}/reject`, { note: 'x' });
  check('ADJ-04 phiếu đã xử lý: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await dual.post(`/invoices/${inv2.id}/adjustments`, { amount: 50000, reason: 'Thu thêm phí vệ sinh' });
  const adj2 = r.body.data;
  r = await dual.post(`/adjustments/${adj2.id}/approve`);
  check('ADJ-03 tự duyệt phiếu mình lập: 403 SELF_APPROVAL_NOT_ALLOWED', r.status === 403 && code(r) === 'SELF_APPROVAL_NOT_ALLOWED', r.body);
  r = await owner.post(`/adjustments/${adj2.id}/reject`, {});
  check('ADJ-04 từ chối thiếu lý do: 400', r.status === 400 && hasDetail(r, 'note', 'REQUIRED'), r.body);
  r = await owner.post(`/adjustments/${adj2.id}/reject`, { note: 'Không có căn cứ' });
  check('ADJ-04 từ chối: REJECTED', r.status === 200 && r.body.data.status === 'REJECTED', r.body);
  notes = (await approvalNotes(dual, adj2.id)).filter((n) => n.type === 'APPROVAL_DECIDED');
  check('Thông báo người lập: phiếu bị từ chối kèm lý do', notes.length === 1 && notes[0].title.endsWith('bị từ chối') && notes[0].message.includes('Không có căn cứ'), notes);
  r = await owner.get(`/adjustments?invoiceId=${inv2.id}`);
  check('ADJ-02 danh sách theo hóa đơn', r.status === 200 && r.body.data.length === 2, r.body);

  console.log('== Rút lại phiếu điều chỉnh');
  r = await accountant.post(`/invoices/${inv2.id}/adjustments`, { amount: -100000, reason: 'Giảm nhầm, sẽ rút lại' });
  const adj3 = r.body.data;
  r = await dual.post(`/adjustments/${adj3.id}/withdraw`);
  check('Rút phiếu điều chỉnh của người khác: 403 NOT_REQUESTER', r.status === 403 && code(r) === 'NOT_REQUESTER', r.body);
  r = await manager.post(`/adjustments/${adj3.id}/withdraw`);
  check('Quản lý gọi rút phiếu điều chỉnh: 403 FORBIDDEN', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await accountant.post(`/adjustments/${adj3.id}/withdraw`);
  check('Rút lại không tạo thông báo kết quả', (await approvalNotes(accountant, adj3.id)).length === 0);
  check('Người lập rút phiếu: 200 WITHDRAWN, người đóng là người lập', r.status === 200 && r.body.data.status === 'WITHDRAWN' && r.body.data.decidedBy?.id === adj3.requestedBy.id, r.body);
  r = await manager.post(`/adjustments/${adj3.id}/approve`, {});
  check('Duyệt phiếu đã rút: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await accountant.post(`/adjustments/${adj3.id}/withdraw`);
  check('Rút lại lần nữa: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await accountant.get(`/invoices/${inv2.id}`);
  check('Phiếu đã rút không đổi số phải trả', r.body.data.adjustmentTotal === -200000, r.body);
  r = await owner.get('/adjustments?status=WITHDRAWN');
  check('ADJ-02 lọc trạng thái WITHDRAWN', r.status === 200 && r.body.data.some((a) => a.id === adj3.id) && r.body.data.every((a) => a.status === 'WITHDRAWN'), r.body);
  r = await owner.get(`/audit-logs?action=ADJUSTMENT_WITHDRAWN&entityId=${adj3.id}`);
  check('Nhật ký ADJUSTMENT_WITHDRAWN', r.status === 200 && r.body.data?.length === 1, r.body);

  console.log('== PAY-05..08 Hủy thanh toán');
  r = await accountant.post(`/payments/${pay1.id}/cancellation-requests`, { reason: 'Ghi nhầm hóa đơn' });
  check('PAY-05 yêu cầu hủy: PENDING, thanh toán chờ hủy vẫn được tính', r.status === 201 && r.body.data.status === 'PENDING', r.body);
  const cr1 = r.body.data;
  notes = await approvalNotes(manager, cr1.id);
  check('Thông báo Quản lý: yêu cầu hủy phiếu thu chờ duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_REQUESTED' && notes[0].relatedType === 'PAYMENT_CANCELLATION' && notes[0].message.includes('Ghi nhầm hóa đơn'), notes);
  check('Chủ nhà cũng được báo, người gửi thì không', (await approvalNotes(owner, cr1.id)).length === 1 && (await approvalNotes(accountant, cr1.id)).length === 0);
  r = await accountant.get(`/invoices/${inv1.id}`);
  check('Hóa đơn vẫn PAID khi đang chờ hủy', r.body.data.status === 'PAID' && r.body.data.payments.find((p) => p.id === pay1.id).status === 'PENDING_CANCELLATION', r.body);
  r = await manager.get(`/payments/${pay1.id}`);
  check('PAY-03 kèm yêu cầu hủy đang chờ: lý do, người gửi', r.status === 200 && r.body.data.cancellationRequest?.id === cr1.id && r.body.data.cancellationRequest.status === 'PENDING' && r.body.data.cancellationRequest.reason === 'Ghi nhầm hóa đơn' && Boolean(r.body.data.cancellationRequest.requestedBy?.fullName), r.body);
  r = await accountant.post(`/payments/${pay1.id}/cancellation-requests`, { reason: 'Gửi lại lần nữa' });
  check('PAY-05 đang chờ hủy: 409 CANCELLATION_ALREADY_PENDING', r.status === 409 && code(r) === 'CANCELLATION_ALREADY_PENDING', r.body);
  r = await manager.post(`/cancellation-requests/${cr1.id}/approve`);
  check('PAY-07 duyệt hủy', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  notes = await approvalNotes(accountant, cr1.id);
  check('Thông báo người gửi: yêu cầu hủy phiếu thu đã được duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_DECIDED' && notes[0].relatedType === 'PAYMENT_CANCELLATION', notes);
  r = await accountant.get(`/invoices/${inv1.id}`);
  check('Hóa đơn tính lại: còn nợ 2.000.000, PARTIALLY_PAID', r.body.data.balance === 2000000 && r.body.data.status === 'PARTIALLY_PAID', r.body);
  r = await accountant.get(`/payments/${pay1.id}`);
  check('PAY-03 phiếu đã hủy kèm người duyệt', r.body.data.status === 'CANCELLED' && r.body.data.cancellationRequest?.status === 'APPROVED' && Boolean(r.body.data.cancellationRequest.decidedBy?.fullName), r.body);
  r = await accountant.post(`/payments/${pay1.id}/cancellation-requests`, { reason: 'Hủy lần nữa' });
  check('PAY-05 thanh toán đã hủy: 409 PAYMENT_ALREADY_CANCELLED', r.status === 409 && code(r) === 'PAYMENT_ALREADY_CANCELLED', r.body);
  r = await accountant.post(`/payments/${pay2.id}/cancellation-requests`, { reason: 'Thử từ chối' });
  r = await owner.post(`/cancellation-requests/${r.body.data.id}/reject`, { note: 'Thanh toán đúng' });
  check('PAY-08 từ chối hủy: thanh toán trở về VALID', r.status === 200 && r.body.data.status === 'REJECTED', r.body);
  r = await accountant.get(`/payments/${pay2.id}`);
  check('Thanh toán VALID, kèm yêu cầu bị từ chối và lý do', r.body.data.status === 'VALID' && r.body.data.cancellationRequest?.status === 'REJECTED' && r.body.data.cancellationRequest.decisionNote === 'Thanh toán đúng', r.body);
  r = await owner.get('/cancellation-requests?status=APPROVED');
  check('PAY-06 danh sách yêu cầu hủy', r.status === 200 && r.body.data.some((c) => c.id === cr1.id), r.body);

  console.log('== Rút lại yêu cầu hủy thanh toán');
  r = await accountant.post(`/payments/${pay2.id}/cancellation-requests`, { reason: 'Gửi nhầm, sẽ rút lại' });
  const cr3 = r.body.data;
  r = await dual.post(`/cancellation-requests/${cr3.id}/withdraw`);
  check('Rút yêu cầu hủy của người khác: 403 NOT_REQUESTER', r.status === 403 && code(r) === 'NOT_REQUESTER', r.body);
  r = await owner.post(`/cancellation-requests/${cr3.id}/withdraw`);
  check('Chủ nhà gọi rút yêu cầu hủy: 403 FORBIDDEN', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await accountant.post(`/cancellation-requests/${cr3.id}/withdraw`);
  check('Người gửi rút yêu cầu hủy: 200 WITHDRAWN', r.status === 200 && r.body.data.status === 'WITHDRAWN', r.body);
  r = await accountant.get(`/payments/${pay2.id}`);
  check('Thanh toán trở về VALID, chi tiết kèm yêu cầu đã rút', r.body.data.status === 'VALID' && r.body.data.cancellationRequest?.status === 'WITHDRAWN', r.body);
  r = await owner.post(`/cancellation-requests/${cr3.id}/approve`, {});
  check('Duyệt yêu cầu đã rút: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await accountant.post(`/payments/${pay2.id}/cancellation-requests`, { reason: 'Gửi lại sau khi rút' });
  check('Gửi lại yêu cầu hủy sau khi rút: 201', r.status === 201 && r.body.data.status === 'PENDING', r.body);
  r = await accountant.post(`/cancellation-requests/${r.body.data.id}/withdraw`);
  check('Rút lần hai: thanh toán VALID như ban đầu', r.status === 200 && r.body.data.status === 'WITHDRAWN', r.body);
  r = await owner.get('/cancellation-requests?status=WITHDRAWN');
  check('PAY-06 lọc trạng thái WITHDRAWN', r.status === 200 && r.body.data.length === 2 && r.body.data.every((c) => c.status === 'WITHDRAWN'), r.body);
  r = await owner.get(`/audit-logs?action=PAYMENT_CANCELLATION_WITHDRAWN&entityId=${pay2.id}`);
  check('Nhật ký PAYMENT_CANCELLATION_WITHDRAWN', r.status === 200 && r.body.data?.length === 2, r.body);

  console.log('== EXP, RPT Báo cáo');
  r = await owner.post('/expense-categories', { name: 'Sửa chữa' });
  const cat = r.body.data;
  r = await owner.post('/expense-categories', { name: 'sửa chữa' });
  check('EXP-02 trùng tên loại chi: 409 CATEGORY_NAME_TAKEN', r.status === 409 && code(r) === 'CATEGORY_NAME_TAKEN', r.body);
  r = await accountant.post('/expenses', { spentOn: TODAY, categoryId: cat.id, amount: 500000, description: 'Thay bóng đèn' });
  check('EXP-04 ghi khoản chi', r.status === 201 && r.body.data.categoryName === 'Sửa chữa', r.body);
  r = await owner.get('/audit-logs?action=EXPENSE_CREATED');
  const expenseLog = r.body.data?.[0];
  check('Nhật ký khoản chi ghi ngày chi theo dạng Việt Nam', expenseLog?.summary.endsWith(`ngày ${vnDueDate(TODAY)}`), expenseLog);
  r = await accountant.get(`/expenses?fromDate=${CUR_START}`);
  check('EXP-03 danh sách khoản chi', r.status === 200 && r.body.data.length === 1, r.body);
  r = await accountant.get('/reports/debts');
  const debtK1 = r.body.data.find((d) => d.contractId === k1.id);
  check('RPT-01 công nợ theo hợp đồng, có meta.totals', r.status === 200 && debtK1?.totalBalance === 2000000 && r.body.meta.totals.rowCount >= 2, r.body);
  r = await owner.get(`/reports/revenue?fromMonth=${PREV}&toMonth=${CUR}`);
  const curRev = r.body.data.find((m) => m.month === CUR);
  check('RPT-02 doanh thu là tiền thực thu; thanh toán hủy chỉ đối chiếu', r.status === 200 && r.body.data.length === 2 && curRev.totalCollected === pay2.amount && curRev.cancelledAmount === 2000000 && curRev.bankTransferAmount === pay2.amount, r.body);
  r = await owner.get(`/reports/revenue?fromMonth=${addMonths(CUR_START, -13).slice(0, 7)}&toMonth=${CUR}`);
  check('RPT-02 quá 12 tháng: 400', r.status === 400, r.body);
  r = await owner.get(`/reports/profit?fromMonth=${CUR}&toMonth=${CUR}`);
  check('RPT-03 lợi nhuận = doanh thu - chi', r.status === 200 && r.body.data[0].expenses === 500000 && r.body.data[0].profit === pay2.amount - 500000, r.body);
  r = await manager.get('/reports/occupancy');
  check('RPT-04 lấp đầy', r.status === 200 && r.body.data.occupiedRooms >= 2 && r.body.data.occupancyRate > 0, r.body);
  r = await accountant.get('/reports/debts/export');
  check('RPT-05 xuất công nợ: file xlsx', r.status === 200 && r.headers.get('content-type').includes('spreadsheetml') && r.buffer.subarray(0, 2).toString() === 'PK' && /bao-cao-debts-\d{8}\.xlsx/.test(r.headers.get('content-disposition')), Object.fromEntries(r.headers));
  r = await accountant.get(`/reports/revenue/export?fromMonth=${CUR}&toMonth=${CUR}`);
  check('RPT-05 ACCOUNTANT xuất doanh thu: 403', r.status === 403, r.body);
  r = await owner.get('/reports/revenue/export');
  check('RPT-05 thiếu tham số: 400', r.status === 400, r.body);
  r = await manager.get('/occupants/export');
  check('OCC-06 xuất danh sách người ở', r.status === 200 && r.buffer.subarray(0, 2).toString() === 'PK', r.status);
  r = await owner.get('/audit-logs?action=PERSONAL_DATA_EXPORTED');
  check('OCC-06 ghi nhật ký PERSONAL_DATA_EXPORTED', r.body.data.length === 1, r.body);

  console.log('== SRCH Tìm kiếm');
  r = await manager.get('/search?q=hoang van');
  check('SRCH-01 không dấu, MANAGER thấy SĐT', r.status === 200 && r.body.data.occupants.some((o) => o.fullName === 'Hoàng Văn K' && 'phone' in o), r.body);
  r = await accountant.get('/search?q=b101&types=rooms,invoices');
  check('SRCH-01 ACCOUNTANT: phòng, hóa đơn; không có nhóm người ở', r.status === 200 && r.body.data.rooms[0]?.code === 'B101' && r.body.data.invoices.length >= 1 && !('occupants' in r.body.data), r.body);
  r = await accountant.get('/search?q=a');
  check('SRCH-01 từ khóa dưới 2 ký tự: 400', r.status === 400, r.body);

  console.log('== TEN Cổng người thuê');
  const tenant = new Client('tenant-b101');
  await tenant.login('b101.tenant', k1Temp);
  await tenant.post('/auth/change-password', { currentPassword: k1Temp, newPassword: 'NguoiThue2026' });
  r = await tenant.get('/me/room');
  check('TEN-01 phòng, hợp đồng, người cùng phòng (chỉ họ tên)', r.status === 200 && r.body.data.room.code === 'B101' && r.body.data.occupants.every((o) => Object.keys(o).sort().join() === 'fullName,isPrimary'), r.body);
  r = await tenant.get('/me/invoices');
  check('TEN-02 chỉ hóa đơn của hợp đồng mình', r.status === 200 && r.body.data.length === 1 && r.body.data[0].id === inv1.id, r.body);
  r = await tenant.get(`/me/invoices/${inv2.id}`);
  check('TEN-03 hóa đơn phòng khác: 404', r.status === 404 && code(r) === 'RESOURCE_NOT_FOUND', r.body);
  r = await tenant.get(`/me/invoices/${inv1.id}`);
  check('TEN-03 thanh toán không có người thu', r.status === 200 && r.body.data.payments.every((p) => !('recordedBy' in p)), r.body);
  r = await tenant.get('/me/payments');
  check('TEN-04 lịch sử thanh toán', r.status === 200 && r.body.data.length === 2 && r.body.data.every((p) => !('recordedBy' in p)), r.body);
  r = await tenant.get(`/me/payments/${pay2.id}/receipt`);
  check('TEN-05 biên lai', r.status === 200 && r.body.data.receiptNumber === pay2.receiptNumber, r.body);
  r = await tenant.get(`/me/payments/${pay1.id}/receipt`);
  check('TEN-05 biên lai của lần thu đã hủy có trạng thái CANCELLED', r.status === 200 && r.body.data.status === 'CANCELLED', r.body);
  r = await tenant.get(`/payments/${pay2.id}/receipt`);
  check('PAY-04 người thuê phải dùng API biên lai của mình', r.status === 403, r.body);
  r = await owner.get(`/payments/${pay2.id}/receipt`);
  check('PAY-04 không cấp biên lai qua vai trò chỉ xem giao dịch', r.status === 403, r.body);
  r = await tenant.get(`/invoices/${inv1.id}`);
  check('Người thuê gọi INV-02: 403', r.status === 403, r.body);
  r = await tenant.get('/me/contract');
  check('TEN-06 hợp đồng, người ở chỉ họ tên', r.status === 200 && r.body.data.id === k1.id && r.body.data.occupants.every((o) => !('phone' in o)), r.body);
  r = await tenant.get('/notifications');
  check('NTF-01 có thông báo hóa đơn mới', r.body.data.some((n) => n.type === 'INVOICE_ISSUED' && n.relatedId === inv1.id) && r.body.meta.unreadCount >= 1, r.body);
  const issuedNote = r.body.data.find((n) => n.type === 'INVOICE_ISSUED' && n.relatedId === inv1.id);
  check('NTF-01 hạn thanh toán ghi theo ngày Việt Nam', issuedNote?.message.endsWith(`hạn thanh toán ${vnDueDate(inv1.dueDate)}`), issuedNote);

  r = await tenant.post('/me/requests', { type: 'MAINTENANCE', title: 'Bóng đèn hỏng', description: 'Phòng tắm' });
  check('TEN-07 yêu cầu sửa chữa: NEW', r.status === 201 && r.body.data.status === 'NEW' && r.body.data.roomCode === 'B101', r.body);
  const req1 = r.body.data;
  r = await tenant.post('/me/requests', { type: 'OCCUPANT_CHANGE', title: 'Thêm người ở', occupantChange: { action: 'ADD', proposedData: { fullName: 'Trịnh P' } } });
  check('TEN-07 thêm người thiếu trường bắt buộc: 400, field occupantChange.proposedData.idNumber', r.status === 400 && hasDetail(r, 'occupantChange.proposedData.idNumber', 'REQUIRED'), r.body);
  r = await tenant.post('/me/requests', { type: 'OCCUPANT_CHANGE', title: 'Thêm người ở', occupantChange: { action: 'ADD', proposedData: person('Trịnh P', '079000000013', { relationshipToPrimary: 'Em' }) } });
  check('TEN-07 thêm người ở: PENDING', r.status === 201 && r.body.data.status === 'PENDING' && r.body.data.occupantChange.action === 'ADD', r.body);
  const req2 = r.body.data;
  r = await tenant.post('/me/requests', { type: 'OCCUPANT_CHANGE', title: 'Người ở rời đi', occupantChange: { action: 'MOVE_OUT', occupantId: k2.primaryTenant.occupantId, moveOutDate: TODAY } });
  check('TEN-07 người ở không thuộc phòng mình: 404', r.status === 404, r.body);
  const wife = k1.occupants.find((o) => !o.isPrimary).id;
  r = await tenant.post('/me/requests', { type: 'OCCUPANT_CHANGE', title: 'Người ở rời đi', occupantChange: { action: 'MOVE_OUT', occupantId: wife, moveOutDate: TODAY } });
  const req3 = r.body.data;
  r = await tenant.get('/me/requests');
  check('TEN-08 yêu cầu đã gửi', r.status === 200 && r.body.data.length === 3, r.body);

  console.log('== REQ Xử lý yêu cầu');
  r = await manager.post(`/requests/${req1.id}/approve`);
  check('REQ-03 với yêu cầu sửa chữa: 409 INVALID_REQUEST_TYPE', r.status === 409 && code(r) === 'INVALID_REQUEST_TYPE', r.body);
  r = await manager.patch(`/requests/${req1.id}/status`, { status: 'DONE' });
  check('REQ-05 NEW sang DONE: 409 INVALID_STATUS_TRANSITION', r.status === 409 && code(r) === 'INVALID_STATUS_TRANSITION', r.body);
  r = await manager.patch(`/requests/${req1.id}/status`, { status: 'IN_PROGRESS' });
  r = await manager.patch(`/requests/${req1.id}/status`, { status: 'DONE', responseNote: 'Đã thay bóng' });
  check('REQ-05 IN_PROGRESS sang DONE', r.status === 200 && r.body.data.status === 'DONE' && r.body.data.handledBy?.fullName === 'Quản lý', r.body);
  r = await manager.post(`/requests/${req2.id}/approve`, { responseNote: 'Đã thêm' });
  check('REQ-03 duyệt thêm người ở: APPROVED', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  r = await manager.get(`/rooms/${b101}/occupants`);
  check('Người ở mới được thêm vào hợp đồng', r.body.data.some((o) => o.fullName === 'Trịnh P'), r.body);
  r = await manager.post(`/requests/${req2.id}/approve`);
  check('REQ-03 duyệt lại: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await manager.post(`/requests/${req3.id}/reject`, {});
  check('REQ-04 từ chối thiếu phản hồi: 400', r.status === 400 && hasDetail(r, 'responseNote', 'REQUIRED'), r.body);
  r = await manager.post(`/requests/${req3.id}/reject`, { responseNote: 'Cần ký xác nhận' });
  check('REQ-04 từ chối', r.status === 200 && r.body.data.status === 'REJECTED', r.body);
  r = await tenant.get('/notifications?isRead=false');
  check('Người gửi nhận thông báo REQUEST_PROCESSED', r.body.data.filter((n) => n.type === 'REQUEST_PROCESSED').length === 3, r.body);
  const unreadBefore = r.body.meta.unreadCount;
  const notificationToRead = r.body.data.find((n) => n.type === 'REQUEST_PROCESSED').id;
  r = await manager.post(`/notifications/${notificationToRead}/read`);
  check('NTF-02 không thể đánh dấu thông báo thật của người khác', r.status === 404, r.body);
  r = await tenant.get('/notifications?isRead=false&pageSize=1');
  check('NTF-01 phân trang giữ tổng số chưa đọc', r.status === 200 && r.body.data.length === 1 && r.body.meta.totalPages === unreadBefore && r.body.meta.unreadCount === unreadBefore, r.body);
  for (let attempt = 0; attempt < 2; attempt++) {
    r = await tenant.post(`/notifications/${notificationToRead}/read`);
    check('NTF-02 đánh dấu một mục, gọi lại vẫn thành công', r.status === 204, r.body);
  }
  r = await tenant.get('/notifications?isRead=false');
  check('NTF-01 loại mục vừa đọc và giảm đúng một thông báo', r.status === 200 && r.body.meta.unreadCount === unreadBefore - 1 && !r.body.data.some((n) => n.id === notificationToRead), r.body);
  r = await tenant.get('/notifications?isRead=true');
  check('NTF-01 lọc đã đọc vẫn trả tổng số chưa đọc', r.status === 200 && r.body.meta.unreadCount === unreadBefore - 1 && r.body.data.some((n) => n.id === notificationToRead && n.isRead), r.body);
  r = await tenant.post('/notifications/read-all');
  check('NTF-03 đánh dấu tất cả thông báo đang có', r.status === 204, r.body);
  r = await tenant.get('/notifications?isRead=false');
  check('NTF-01 không còn mục chưa đọc sau khi đánh dấu tất cả', r.status === 200 && r.body.data.length === 0 && r.body.meta.unreadCount === 0, r.body);
  r = await manager.get('/requests?type=OCCUPANT_CHANGE');
  check('REQ-01 danh sách theo loại', r.status === 200 && r.body.data.length === 2, r.body);

  console.log('== CTR-08, CTR-04 Thanh lý');
  const end = { endedOn: TODAY, finalReadings: readings(1400, 50), extraCharges: [{ description: 'Vệ sinh phòng', amount: 100000 }] };
  r = await manager.post(`/contracts/${k1.id}/settlement-preview`, { ...end, finalReadings: [{ meterType: 'ELECTRICITY', reading: 1400 }] });
  check('CTR-08 thiếu chỉ số trả phòng: FINAL_READING_REQUIRED', r.status === 400 && hasDetail(r, 'finalReadings', 'FINAL_READING_REQUIRED'), r.body);
  r = await manager.post(`/contracts/${k1.id}/settlement-preview`, { ...end, finalReadings: readings(1300, 50) });
  check('CTR-08 chỉ số nhỏ hơn chỉ số gần nhất: READING_DECREASED', r.status === 400 && hasDetail(r, 'finalReadings', 'READING_DECREASED'), r.body);
  r = await manager.post(`/contracts/${k1.id}/settlement-preview`, { ...end, endedOn: addDays(PREV_START, -1) });
  check('CTR-08 ngày kết thúc trước ngày bắt đầu: OUT_OF_RANGE', r.status === 400 && hasDetail(r, 'endedOn', 'OUT_OF_RANGE'), r.body);
  r = await manager.post(`/contracts/${k1.id}/settlement-preview`, { ...end, dueDate: addDays(TODAY, -1) });
  check('CTR-08 hạn trước ngày kết thúc: DUE_BEFORE_BILLING', r.status === 400 && hasDetail(r, 'dueDate', 'DUE_BEFORE_BILLING'), r.body);

  r = await manager.post(`/contracts/${k1.id}/settlement-preview`, end);
  const days = Number(TODAY.slice(8));
  const month = dim(CUR_START);
  const part = (q, price) => (days === month ? q * price : prorate(q, price, days, month));
  const persons = 2 + (TODAY === CUR_START ? 1 : 0);
  const expectSub = part(1, 3000000) + 50 * 3456 + 2 * 25000 + part(1, 100000) + part(persons, 30000) + part(1, 100000) + 100000;
  const expectTotal = roundTotal(expectSub);
  const applied = Math.min(3000000, expectTotal + 2000000);
  const pv = r.body?.data;
  check('CTR-08 khoảng chưa có hóa đơn tháng: từ đầu tháng này đến ngày kết thúc', r.status === 200 && pv.uncoveredFrom === CUR_START && pv.uncoveredTo === TODAY, pv);
  check('CTR-08 tiền phòng, khoản cố định theo ngày; điện nước từ chỉ số đã lập hóa đơn', pv?.subtotal === expectSub && pv.totalAmount === expectTotal && pv.lines.find((l) => l.description === 'Điện')?.previousReading === 1350, pv);
  check('CTR-08 cấn trừ cọc vào thanh lý và nợ khác', pv?.otherOutstanding === 2000000 && pv.deposit.applied === applied && pv.deposit.refund === 3000000 - applied && pv.remainingDebt === expectTotal + 2000000 - applied, pv);

  const endKey = key();
  r = await manager.post(`/contracts/${k1.id}/end`, { ...end, endNote: 'Trả phòng đúng hạn' }, { 'Idempotency-Key': endKey });
  const ended = r.body?.data;
  check('CTR-04 kết thúc: ENDED, hóa đơn thanh lý TL-YYYYMMDD-B101', r.status === 200 && ended.contract.status === 'ENDED' && ended.settlementInvoice.code === `TL-${TODAY.replaceAll('-', '')}-B101` && ended.settlementInvoice.invoiceType === 'SETTLEMENT' && ended.settlementInvoice.period === null, ended);
  check('CTR-04 tiền cọc: cấn trừ, trả lại', ended?.deposit.applied === applied && ended.deposit.refund === 3000000 - applied && ended.contract.depositApplied === applied && ended.contract.depositRefundAmount === 3000000 - applied, ended?.deposit);
  check('CTR-04 chỉ số trả phòng lưu trên hợp đồng', ended?.contract.finalReadings.length === 2 && ended.contract.settlementInvoiceId === ended.settlementInvoice.id, ended?.contract);
  check('Người ở rời đi cùng ngày kết thúc', ended?.contract.occupants.every((o) => o.moveOutDate !== null), ended?.contract.occupants);
  r = await tenant.get('/notifications');
  const settlementNote = r.body?.data?.find((n) => n.relatedId === ended?.settlementInvoice.id);
  check('CTR-04 thông báo hóa đơn thanh lý ghi hạn theo ngày Việt Nam', settlementNote?.message.endsWith(`hạn thanh toán ${vnDueDate(ended.settlementInvoice.dueDate)}`), settlementNote ?? r.body);
  r = await manager.post(`/contracts/${k1.id}/end`, { ...end, endNote: 'Trả phòng đúng hạn' }, { 'Idempotency-Key': endKey });
  check('CTR-04 gửi lặp cùng khóa: trả lại kết quả cũ', r.status === 200 && r.body.data.settlementInvoice.id === ended.settlementInvoice.id, r.body);
  r = await manager.post(`/contracts/${k1.id}/end`, end);
  check('CTR-04 hợp đồng đã kết thúc: 409 CONTRACT_ALREADY_ENDED', r.status === 409 && code(r) === 'CONTRACT_ALREADY_ENDED', r.body);
  r = await manager.get(`/rooms/${b101}`);
  check('Phòng B101 trở về VACANT', r.body.data.status === 'VACANT' && r.body.data.activeContract === null, r.body);
  // Kỳ trước đã phát hành B101 rồi mới thanh lý: số phòng cần lập vẫn tính B101, bằng số phòng của bản xem trước
  r = await accountant.get(`/billing-periods/${periodId}`);
  const periodAfterEnd = r.body?.data;
  r = await manager.get(`/billing-periods/${periodId}/preview`);
  const previewRooms = r.body?.data?.rooms ?? [];
  check(
    'BIL-03 kỳ đã phát hành rồi thanh lý: số phòng cần lập gồm phòng đã có hóa đơn, khớp bản xem trước',
    periodAfterEnd?.issuedInvoiceCount <= periodAfterEnd?.eligibleRoomCount && periodAfterEnd.eligibleRoomCount === previewRooms.length,
    { eligibleRoomCount: periodAfterEnd?.eligibleRoomCount, issuedInvoiceCount: periodAfterEnd?.issuedInvoiceCount, rooms: previewRooms.map((x) => `${x.roomCode}:${x.status}`) },
  );
  r = await accountant.get(`/payments?method=DEPOSIT`);
  const deposits = r.body.data;
  check('Thanh toán DEPOSIT: thanh lý trước rồi hóa đơn còn nợ khác', deposits.length >= 1 && deposits.reduce((s, p) => s + p.amount, 0) === applied, deposits);
  r = await accountant.post(`/payments/${deposits[0].id}/cancellation-requests`, { reason: 'Thử hủy cấn trừ' });
  check('PAY-05 khoản cấn trừ cọc: 409 PAYMENT_NOT_CANCELLABLE', r.status === 409 && code(r) === 'PAYMENT_NOT_CANCELLABLE', r.body);
  r = await owner.get(`/reports/revenue?fromMonth=${CUR}&toMonth=${CUR}`);
  check('RPT-02 tiền cọc cấn trừ tính vào doanh thu tháng thanh lý', r.body.data[0].depositAmount === applied, r.body);

  console.log('== REF Hoàn tiền trả thừa (BR-39)');
  const revBefore = r.body.data[0];
  const tlId = ended.settlementInvoice.id;
  let tl = (await accountant.get(`/invoices/${tlId}`)).body.data;
  let topUp = 0;
  if (tl.balance > 0) {
    // Cọc không đủ: trả nốt để hóa đơn thanh lý thành PAID
    topUp = tl.balance;
    await accountant.post('/payments', { invoiceId: tlId, amount: topUp, method: 'CASH', payerName: 'Hoàng Văn K', paidOn: TODAY }, { 'Idempotency-Key': key() });
    tl = (await accountant.get(`/invoices/${tlId}`)).body.data;
  }
  check('Hóa đơn thanh lý đã trả đủ, có khoản cấn trừ cọc', tl.status === 'PAID' && tl.payments.some((p) => p.method === 'DEPOSIT'), tl);
  r = await accountant.post(`/invoices/${tlId}/adjustments`, { amount: -100000, reason: 'Phí vệ sinh phòng thu nhầm' });
  check('ADJ-01 giảm hóa đơn đã trả đủ bằng cọc: 201 (trước đây bị chặn)', r.status === 201 && r.body.data.status === 'PENDING', r.body);
  r = await manager.post(`/adjustments/${r.body.data.id}/approve`, { note: 'Đồng ý' });
  check('ADJ-03 duyệt phiếu giảm', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  tl = (await accountant.get(`/invoices/${tlId}`)).body.data;
  check('Hóa đơn trả thừa: OVERPAID, refundDue 100.000, balance 0', tl.status === 'OVERPAID' && tl.refundDue === 100000 && tl.balance === 0 && tl.refundedAmount === 0, tl);
  r = await accountant.get('/invoices?status=OVERPAID');
  check('INV-01 lọc OVERPAID', r.status === 200 && r.body.data.some((i) => i.id === tlId), r.body);
  r = await accountant.post('/payments', { invoiceId: tlId, amount: 1000, method: 'CASH', payerName: 'Hoàng Văn K', paidOn: TODAY }, { 'Idempotency-Key': key() });
  check('PAY-01 hóa đơn trả thừa: 409 INVOICE_ALREADY_PAID', r.status === 409 && code(r) === 'INVOICE_ALREADY_PAID', r.body);

  const cashRefund = { amount: 60000, method: 'CASH', refundedOn: TODAY };
  r = await accountant.post(`/invoices/${tlId}/refunds`, cashRefund);
  check('REF-01 thiếu Idempotency-Key: 400 IDEMPOTENCY_KEY_REQUIRED', r.status === 400 && code(r) === 'IDEMPOTENCY_KEY_REQUIRED', r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { ...cashRefund, amount: 100001 }, { 'Idempotency-Key': key() });
  check('REF-01 vượt số trả thừa: 409 AMOUNT_EXCEEDS_REFUND_DUE kèm số trả thừa', r.status === 409 && code(r) === 'AMOUNT_EXCEEDS_REFUND_DUE' && r.body.error.details[0].refundDue === 100000, r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { ...cashRefund, refundedOn: addDays(TODAY, 1) }, { 'Idempotency-Key': key() });
  check('REF-01 ngày hoàn sau hôm nay: DATE_IN_FUTURE', r.status === 400 && hasDetail(r, 'refundedOn', 'DATE_IN_FUTURE'), r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { amount: 10000, method: 'OFFSET', refundedOn: TODAY }, { 'Idempotency-Key': key() });
  check('REF-01 OFFSET thiếu hóa đơn được cấn trừ: 400', r.status === 400 && hasDetail(r, 'targetInvoiceId', 'REQUIRED'), r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { amount: 10000, method: 'OFFSET', targetInvoiceId: inv2.id, refundedOn: TODAY }, { 'Idempotency-Key': key() });
  check('REF-01 OFFSET sang hóa đơn của hợp đồng khác: 400', r.status === 400 && hasDetail(r, 'targetInvoiceId', 'INVALID_FORMAT'), r.body);
  r = await manager.post(`/invoices/${tlId}/refunds`, cashRefund, { 'Idempotency-Key': key() });
  check('REF-01 MANAGER: 403', r.status === 403, r.body);

  // Hóa đơn còn nợ của cùng hợp đồng để cấn trừ
  let target = (await accountant.get(`/invoices/${inv1.id}`)).body.data;
  if (target.balance < 40000) {
    r = await accountant.post(`/invoices/${inv1.id}/adjustments`, { amount: 40000, reason: 'Thu thêm phí sửa khóa' });
    await manager.post(`/adjustments/${r.body.data.id}/approve`);
    target = (await accountant.get(`/invoices/${inv1.id}`)).body.data;
  }
  const targetBalance = target.balance;
  r = await accountant.post(`/invoices/${tlId}/refunds`, { amount: 40000, method: 'OFFSET', targetInvoiceId: inv1.id, refundedOn: TODAY }, { 'Idempotency-Key': key() });
  const offsetRefund = r.body?.data;
  check('REF-01 OFFSET: cấn trừ sang hóa đơn cùng hợp đồng, tạo thanh toán CREDIT', r.status === 201 && offsetRefund.refund.method === 'OFFSET' && offsetRefund.refund.targetInvoice?.id === inv1.id && !!offsetRefund.refund.creditPaymentId && offsetRefund.refund.recipientName === null && /^PH-\d{6}-\d{4}$/.test(offsetRefund.refund.refundNumber), r.body);
  check('REF-01 OFFSET: nguồn còn trả thừa 60.000, đích giảm nợ 40.000', offsetRefund?.invoice.refundDue === 60000 && offsetRefund.invoice.status === 'OVERPAID' && offsetRefund.targetInvoice.balance === targetBalance - 40000, offsetRefund);
  r = await accountant.get(`/payments?method=CREDIT&invoiceId=${inv1.id}`);
  const credit = r.body.data?.find((p) => p.id === offsetRefund?.refund.creditPaymentId);
  check('Thanh toán CREDIT ở hóa đơn được cấn trừ, người nộp là người đứng tên', credit?.amount === 40000 && credit.payer.name === tl.primaryTenantName, r.body);
  r = await accountant.post(`/payments/${offsetRefund?.refund.creditPaymentId}/cancellation-requests`, { reason: 'Thử hủy khoản cấn trừ' });
  check('PAY-05 khoản CREDIT: 409 PAYMENT_NOT_CANCELLABLE', r.status === 409 && code(r) === 'PAYMENT_NOT_CANCELLABLE', r.body);

  const cashKey = key();
  r = await accountant.post(`/invoices/${tlId}/refunds`, cashRefund, { 'Idempotency-Key': cashKey });
  const cash = r.body?.data;
  check('REF-01 CASH: trả lại người đứng tên, hóa đơn về PAID', r.status === 201 && cash.refund.recipientName === tl.primaryTenantName && cash.invoice.refundDue === 0 && cash.invoice.refundedAmount === 100000 && cash.invoice.status === 'PAID' && cash.targetInvoice === null, r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, cashRefund, { 'Idempotency-Key': cashKey });
  check('REF-01 gửi lặp cùng khóa: trả lại phiếu cũ', r.status === 201 && r.body.data.refund.id === cash?.refund.id, r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { ...cashRefund, amount: 1000 }, { 'Idempotency-Key': key() });
  check('REF-01 hết tiền trả thừa: 409 NO_REFUND_DUE', r.status === 409 && code(r) === 'NO_REFUND_DUE', r.body);
  r = await owner.get(`/refunds?invoiceId=${tlId}`);
  check('REF-02 danh sách theo hóa đơn', r.status === 200 && r.body.data.length === 2, r.body);
  r = await manager.get(`/refunds/${cash?.refund.id}`);
  check('REF-03 chi tiết có người lập', r.status === 200 && r.body.data.amount === 60000 && r.body.data.recordedBy?.fullName === 'Kế toán', r.body);
  r = await accountant.get(`/invoices/${tlId}`);
  check('INV-02 có danh sách phiếu hoàn tiền', r.body.data.refunds?.length === 2 && r.body.data.refundedAmount === 100000, r.body);
  r = await tenant.get(`/me/invoices/${tlId}`);
  check('TEN-03 người thuê thấy phiếu hoàn tiền, không thấy người lập', r.status === 200 && r.body.data.refunds?.length === 2 && r.body.data.refunds.every((f) => f.recordedBy === undefined), r.body);

  // Thanh toán của hóa đơn đã hoàn tiền thì không hủy được
  const inv2Due = (await accountant.get(`/invoices/${inv2.id}`)).body.data.balance;
  r = await accountant.post('/payments', { invoiceId: inv2.id, amount: inv2Due, method: 'CASH', payerName: 'Người nộp B102', paidOn: TODAY }, { 'Idempotency-Key': key() });
  const inv2Pay = r.body?.data?.payment;
  r = await accountant.post(`/invoices/${inv2.id}/adjustments`, { amount: -30000, reason: 'Giảm phí gửi xe tháng trước' });
  await owner.post(`/adjustments/${r.body.data.id}/approve`);
  r = await accountant.post(`/invoices/${inv2.id}/refunds`, { amount: 30000, method: 'BANK_TRANSFER', referenceCode: 'FT-HOAN-01', refundedOn: TODAY }, { 'Idempotency-Key': key() });
  check('REF-01 BANK_TRANSFER', r.status === 201 && r.body.data.refund.referenceCode === 'FT-HOAN-01' && r.body.data.invoice.status === 'PAID', r.body);
  r = await accountant.post(`/payments/${inv2Pay?.id}/cancellation-requests`, { reason: 'Thử hủy sau khi đã hoàn' });
  check('PAY-05 thanh toán của hóa đơn đã hoàn: 409 PAYMENT_HAS_REFUND', r.status === 409 && code(r) === 'PAYMENT_HAS_REFUND', r.body);

  r = await owner.get(`/reports/revenue?fromMonth=${CUR}&toMonth=${CUR}`);
  const revAfter = r.body.data[0];
  check('RPT-02 không tính CREDIT, trừ tiền trả lại người thuê', revAfter.totalCollected === revBefore.totalCollected + topUp + inv2Due && revAfter.refundedAmount === revBefore.refundedAmount + 90000 && revAfter.netCollected === revAfter.totalCollected - revAfter.refundedAmount, { revBefore, revAfter, topUp, inv2Due });
  r = await owner.get(`/reports/profit?fromMonth=${CUR}&toMonth=${CUR}`);
  check('RPT-03 doanh thu là netCollected', r.body.data[0].revenue === revAfter.netCollected, r.body);

  console.log('== Hủy phiếu hoàn tiền');
  r = await owner.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Chủ nhà thử gửi yêu cầu' });
  check('Chủ nhà gửi yêu cầu hủy phiếu hoàn: 403 FORBIDDEN', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await accountant.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Ab' });
  check('Lý do dưới 5 ký tự: 400', r.status === 400 && hasDetail(r, 'reason'), r.body);
  r = await accountant.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Lập nhầm, khách chưa nhận tiền' });
  const rc1 = r.body?.data;
  notes = await approvalNotes(owner, rc1?.id);
  check('Thông báo Chủ nhà: yêu cầu hủy phiếu hoàn chờ duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_REQUESTED' && notes[0].relatedType === 'REFUND_CANCELLATION', notes);
  check('Gửi yêu cầu hủy phiếu hoàn: 201 PENDING', r.status === 201 && rc1.status === 'PENDING' && rc1.refundNumber === cash.refund.refundNumber && rc1.method === 'CASH', r.body);
  r = await accountant.get(`/invoices/${tlId}`);
  check('Phiếu chờ hủy vẫn tính vào số đã hoàn', r.body.data.refundedAmount === 100000 && r.body.data.refunds.find((f) => f.id === cash.refund.id)?.status === 'PENDING_CANCELLATION', r.body);
  r = await accountant.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Gửi trùng yêu cầu' });
  check('Gửi lần hai khi đang chờ: 409 REFUND_CANCELLATION_ALREADY_PENDING', r.status === 409 && code(r) === 'REFUND_CANCELLATION_ALREADY_PENDING', r.body);
  r = await dual.post(`/refund-cancellation-requests/${rc1.id}/withdraw`);
  check('Người khác người gửi rút: 403 NOT_REQUESTER', r.status === 403 && code(r) === 'NOT_REQUESTER', r.body);
  r = await accountant.post(`/refund-cancellation-requests/${rc1.id}/withdraw`);
  check('Người gửi rút: 200 WITHDRAWN', r.status === 200 && r.body.data.status === 'WITHDRAWN', r.body);
  check('Rút lại yêu cầu hủy phiếu hoàn không tạo thông báo kết quả', (await approvalNotes(accountant, rc1.id)).length === 0);
  r = await manager.get(`/refunds/${cash.refund.id}`);
  check('REF-03 phiếu trở về VALID, kèm yêu cầu đã rút', r.body.data.status === 'VALID' && r.body.data.cancellationRequest?.status === 'WITHDRAWN', r.body);
  r = await accountant.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Gửi lại để thử từ chối' });
  const rc2 = r.body?.data;
  r = await owner.post(`/refund-cancellation-requests/${rc2?.id}/reject`, {});
  check('Từ chối thiếu lý do: 400', r.status === 400 && hasDetail(r, 'note', 'REQUIRED'), r.body);
  r = await owner.post(`/refund-cancellation-requests/${rc2?.id}/reject`, { note: 'Khách đã ký nhận tiền' });
  check('Từ chối: 200 REJECTED', r.status === 200 && r.body.data.status === 'REJECTED' && r.body.data.decisionNote === 'Khách đã ký nhận tiền', r.body);
  r = await owner.post(`/refund-cancellation-requests/${rc2?.id}/approve`, {});
  check('Duyệt yêu cầu đã xử lý: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  r = await dual.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Khách chưa nhận tiền mặt' });
  const rc3 = r.body?.data;
  check('Kế toán kiêm quản lý gửi yêu cầu: 201', r.status === 201, r.body);
  r = await dual.post(`/refund-cancellation-requests/${rc3?.id}/approve`, {});
  check('Tự duyệt yêu cầu mình gửi: 403 SELF_APPROVAL_NOT_ALLOWED', r.status === 403 && code(r) === 'SELF_APPROVAL_NOT_ALLOWED', r.body);
  r = await accountant.post(`/refund-cancellation-requests/${rc3?.id}/approve`, {});
  check('Kế toán duyệt: 403 FORBIDDEN', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await owner.post(`/refund-cancellation-requests/${rc3?.id}/approve`, { note: 'Đồng ý hủy' });
  check('Chủ nhà duyệt hủy: 200 APPROVED', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  notes = await approvalNotes(dual, rc3?.id);
  check('Thông báo người gửi: yêu cầu hủy phiếu hoàn đã được duyệt', notes.some((n) => n.type === 'APPROVAL_DECIDED' && n.relatedType === 'REFUND_CANCELLATION' && n.message.includes('Đồng ý hủy')), notes);
  r = await accountant.get(`/invoices/${tlId}`);
  check('Hóa đơn tính lại: số đã hoàn 40.000, trả thừa lại 60.000, OVERPAID', r.body.data.refundedAmount === 40000 && r.body.data.refundDue === 60000 && r.body.data.status === 'OVERPAID', r.body);
  r = await accountant.get(`/refunds/${cash.refund.id}`);
  check('Phiếu CANCELLED kèm thời điểm, lý do hủy', r.body.data.status === 'CANCELLED' && r.body.data.cancelReason === 'Khách chưa nhận tiền mặt' && Boolean(r.body.data.cancelledAt) && r.body.data.cancellationRequest?.decidedBy?.fullName === 'Chủ nhà', r.body);
  r = await accountant.post(`/refunds/${cash.refund.id}/cancellation-requests`, { reason: 'Hủy thêm lần nữa' });
  check('Phiếu đã hủy: 409 REFUND_ALREADY_CANCELLED', r.status === 409 && code(r) === 'REFUND_ALREADY_CANCELLED', r.body);
  r = await owner.get(`/reports/revenue?fromMonth=${CUR}&toMonth=${CUR}`);
  check('RPT-02 không trừ phiếu hoàn đã hủy', r.body.data[0].refundedAmount === revAfter.refundedAmount - 60000, { before: revAfter.refundedAmount, after: r.body.data[0].refundedAmount });
  r = await owner.get('/refunds?status=CANCELLED');
  check('REF-02 lọc phiếu đã hủy', r.status === 200 && r.body.data.length === 1 && r.body.data[0].id === cash.refund.id, r.body);
  r = await owner.get('/refund-cancellation-requests?status=PENDING');
  check('Danh sách yêu cầu hủy phiếu hoàn: không còn yêu cầu chờ', r.status === 200 && r.body.data.length === 0, r.body);
  r = await accountant.post(`/invoices/${tlId}/refunds`, { amount: 60000, method: 'CASH', refundedOn: TODAY }, { 'Idempotency-Key': key() });
  check('Lập lại phiếu hoàn sau khi hủy: 201, hóa đơn về PAID', r.status === 201 && r.body.data.invoice.status === 'PAID', r.body);

  // Phiếu cấn trừ 40.000 sang hóa đơn inv1: hủy thì khoản CREDIT ở inv1 hủy theo
  const inv1Before = (await accountant.get(`/invoices/${inv1.id}`)).body.data;
  r = await accountant.post(`/refunds/${offsetRefund.refund.id}/cancellation-requests`, { reason: 'Cấn trừ nhầm hóa đơn' });
  r = await manager.post(`/refund-cancellation-requests/${r.body.data.id}/approve`, {});
  check('Duyệt hủy phiếu cấn trừ: 200 APPROVED', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
  r = await accountant.get(`/payments/${offsetRefund.refund.creditPaymentId}`);
  check('Thanh toán CREDIT đi kèm cũng hủy', r.body.data.status === 'CANCELLED' && r.body.data.cancelReason === `Hủy cùng phiếu hoàn ${offsetRefund.refund.refundNumber}`, r.body);
  r = await accountant.get(`/invoices/${inv1.id}`);
  check('Hóa đơn được cấn trừ nợ lại 40.000', r.body.data.balance === inv1Before.balance + 40000 && r.body.data.paidAmount === inv1Before.paidAmount - 40000, { before: inv1Before.balance, after: r.body.data.balance });
  r = await accountant.get(`/invoices/${tlId}`);
  check('Hóa đơn nguồn: số đã hoàn còn 60.000, trả thừa lại 40.000', r.body.data.refundedAmount === 60000 && r.body.data.refundDue === 40000, r.body);
  r = await owner.get(`/audit-logs?action=REFUND_CANCELLED&entityId=${offsetRefund.refund.id}`);
  check('Nhật ký REFUND_CANCELLED', r.status === 200 && r.body.data?.length === 1, r.body);

  r = await tenant.get('/auth/me');
  check('Người thuê sau khi kết thúc: READ_ONLY 30 ngày', r.status === 200 && r.body.data.status === 'READ_ONLY' && r.body.data.tenant.readOnlyUntil === addDays(TODAY, 30), r.body);
  r = await tenant.post('/me/requests', { type: 'MAINTENANCE', title: 'Còn đồ để lại' });
  check('TEN-07 khi chỉ đọc: 403 TENANT_READ_ONLY', r.status === 403 && code(r) === 'TENANT_READ_ONLY', r.body);
  r = await tenant.patch('/me/profile', { email: 'k@example.com' });
  check('USR-09 khi chỉ đọc: 403 TENANT_READ_ONLY', r.status === 403 && code(r) === 'TENANT_READ_ONLY', r.body);
  r = await tenant.get(`/me/invoices/${ended.settlementInvoice.id}`);
  check('Người thuê xem được hóa đơn thanh lý', r.status === 200, r.body);

  console.log('== Hủy hợp đồng trước khi vào ở');
  r = await manager.post('/contracts', contract(b103, NEXT_START, person('Mai Văn Q', '079000000031'), { initialReadings: readings(0, 0), tenantUsername: 'b103.tenant' }));
  const k3 = r.body.data.contract;
  check('Hợp đồng B103 sắp hiệu lực', k3?.status === 'UPCOMING', r.body);
  r = await manager.post(`/contracts/${k3.id}/end`, { endedOn: addDays(TODAY, -1) });
  check('Hợp đồng chưa bắt đầu: ngày kết thúc phải là hôm nay', r.status === 400 && hasDetail(r, 'endedOn', 'OUT_OF_RANGE'), r.body);
  r = await manager.post(`/contracts/${k3.id}/end`, { endedOn: TODAY, finalReadings: readings(1, 1) });
  check('Hợp đồng chưa bắt đầu: không gửi chỉ số trả phòng', r.status === 400 && hasDetail(r, 'finalReadings'), r.body);
  r = await manager.post(`/contracts/${k3.id}/end`, { endedOn: TODAY });
  check('Hủy trước khi vào ở: không có hóa đơn, trả lại toàn bộ cọc', r.status === 200 && r.body.data.settlementInvoice === null && r.body.data.contract.cancelledBeforeStart === true && r.body.data.deposit.refund === 3000000, r.body);
  r = await manager.get(`/rooms/${b103}`);
  check('Phòng B103 không còn hợp đồng sắp hiệu lực', r.body.data.upcomingContract === null && r.body.data.status === 'VACANT', r.body);

  console.log('== Kỳ tháng này');
  r = await accountant.post('/billing-periods', { period: CUR, dueDate: addDays(TODAY, 20) });
  r = await manager.get(`/billing-periods/${r.body.data.id}/preview`);
  const rooms = r.body?.data?.rooms ?? [];
  check('BIL-04 kỳ này: hợp đồng đã thanh lý không lập hóa đơn tháng, B102 thiếu chỉ số', r.status === 200 && !rooms.some((x) => x.roomCode === 'B101') && rooms.find((x) => x.roomCode === 'B102')?.status === 'SKIPPED', rooms);

  console.log('== BR-26 Tiền phòng thu trước theo chu kỳ');
  const NEXT = NEXT_START.slice(0, 7);
  const cycleStart = `${NEXT}-20`;
  const cycleEnd = lastDay(addMonths(NEXT_START, 2));
  const d1 = dim(NEXT_START) - 20 + 1;
  const cycleSubtotal = prorate(1, 3000000, d1, dim(NEXT_START)) + 2 * 3000000;
  r = await manager.post('/contracts', contract(b103, cycleStart, person('Phan Văn R', '079000000041'), { initialReadings: readings(0, 0), tenantUsername: 'b103.cycle', rentCycleMonths: 13 }));
  check('CTR-02 chu kỳ ngoài 1 đến 12: 400 OUT_OF_RANGE', r.status === 400 && hasDetail(r, 'rentCycleMonths', 'OUT_OF_RANGE'), r.body);
  r = await manager.post('/contracts', contract(b103, cycleStart, person('Phan Văn R', '079000000041'), { initialReadings: readings(0, 0), tenantUsername: 'b103.cycle', rentCycleMonths: 3 }));
  const k4 = r.body?.data?.contract;
  const tp = r.body?.data?.rentCycleInvoice;
  check('CTR-02 chu kỳ 3 tháng: lập ngay hóa đơn tiền phòng chu kỳ đầu', r.status === 201 && k4.rentCycleMonths === 3 && tp?.invoiceType === 'RENT_CYCLE' && tp.code === `TP-${cycleStart.replaceAll('-', '')}-B103` && tp.periodId === null, r.body);
  // Hạn như hóa đơn tháng: ngày bắt đầu chu kỳ cộng số ngày đến hạn mặc định của tòa (SET-01)
  const termDays = (await accountant.get('/billing-settings')).body.data.defaultPaymentTermDays;
  check('Chu kỳ đầu: từ ngày vào ở đến hết tháng thứ 3, hạn là ngày bắt đầu cộng số ngày đến hạn mặc định, tháng lẻ tính theo ngày', tp?.coverageFrom === cycleStart && tp.coverageTo === cycleEnd && tp.dueDate === addDays(cycleStart, termDays) && tp.billingDate === cycleStart && tp.totalAmount === roundTotal(cycleSubtotal), { tp, cycleEnd, cycleSubtotal });
  r = await accountant.get(`/invoices/${tp?.id}`);
  check('Hóa đơn chu kỳ: mỗi tháng một dòng tiền phòng', r.status === 200 && r.body.data.lines.length === 3 && r.body.data.lines.every((l) => l.calculationMethod === 'CONTRACT_RENT') && r.body.data.lines[0].daysCharged === d1 && r.body.data.lines[1].daysCharged === null, r.body.data?.lines);
  r = await accountant.get('/invoices?invoiceType=RENT_CYCLE');
  check('INV-01 lọc RENT_CYCLE', r.status === 200 && r.body.data.some((i) => i.id === tp?.id), r.body);
  r = await owner.get('/audit-logs?action=RENT_CYCLE_INVOICE_ISSUED');
  check('Nhật ký RENT_CYCLE_INVOICE_ISSUED', r.status === 200 && r.body.data.some((a) => a.entityId === tp?.id), r.body);
  const cycleLog = r.body?.data?.find((a) => a.entityId === tp?.id);
  check('Nhật ký hóa đơn chu kỳ ghi khoảng ngày theo dạng Việt Nam', cycleLog?.summary.includes(`${vnDueDate(cycleStart)} đến ${vnDueDate(cycleEnd)}`), cycleLog);

  r = await manager.patch(`/contracts/${k4?.id}`, { rentCycleMonths: 1 });
  check('CTR-06 đổi chu kỳ khi đã có hóa đơn: 409 CONTRACT_HAS_INVOICE', r.status === 409 && code(r) === 'CONTRACT_HAS_INVOICE', r.body);
  r = await manager.patch(`/contracts/${k4?.id}`, { endDate: addDays(cycleEnd, -1) });
  check('CTR-06 ngày kết thúc mới nằm trong hóa đơn chu kỳ: 409 CONTRACT_HAS_INVOICE', r.status === 409 && code(r) === 'CONTRACT_HAS_INVOICE', r.body);

  r = await accountant.post('/billing-periods', { period: NEXT, dueDate: addDays(NEXT_START, 10) });
  const nextPeriodId = r.body?.data?.id;
  await manager.put('/meter-readings', {
    period: NEXT,
    items: [
      { roomId: b103, meterType: 'ELECTRICITY', currentReading: 20 },
      { roomId: b103, meterType: 'WATER', currentReading: 2 },
    ],
  });
  r = await manager.get(`/billing-periods/${nextPeriodId}/preview`);
  const pB103 = r.body?.data?.rooms?.find((x) => x.roomCode === 'B103');
  check('BIL-04 hợp đồng thu theo chu kỳ: hóa đơn tháng không có tiền phòng, khoản khác vẫn tính theo ngày', pB103?.status === 'READY' && !pB103.lines.some((l) => l.calculationMethod === 'CONTRACT_RENT') && pB103.lines.some((l) => l.calculationMethod === 'PER_PERSON' && l.daysCharged === d1), pB103);

  r = await manager.post(`/contracts/${k4?.id}/settlement-preview`, { endedOn: TODAY });
  const unused = r.body?.data?.unusedPrepaidRent;
  check('CTR-08 hủy trước khi vào ở: tiền phòng đã thu trước chưa dùng là cả chu kỳ đầu', r.status === 200 && unused?.from === cycleStart && unused.to === cycleEnd && unused.amount === cycleSubtotal, r.body);

  r = await manager.post(`/contracts/${k4?.id}/renew`, { newEndDate: addDays(addMonths(cycleStart, 24), -1), signedOn: TODAY, newRentCycleMonths: 6 });
  check('CTR-07 gia hạn đổi chu kỳ: lưu chu kỳ mới, chu kỳ đang áp dụng chưa đổi', r.status === 200 && r.body.data.renewals[0].rentCycleMonths === 6 && r.body.data.currentRentCycleMonths === 3, r.body);

  console.log('== MTR-03..06 Thay công tơ, công tơ quay vòng');
  const ownerManager = new Client('owner-manager');
  r = await ownerManager.login('chuquanly01', 'Abc@12345');
  check('Đăng nhập chuquanly01 (OWNER + MANAGER)', r.status === 200, r.body);
  const vnDate = (d) => d.split('-').reverse().join('/');
  const curPeriodId = (await owner.get('/billing-periods')).body.data.find((p) => p.period === CUR)?.id;
  const rowsB102 = async (period = CUR) => (await manager.get(`/meter-readings?period=${period}`)).body.data.filter((x) => x.roomCode === 'B102');
  let cur102 = await rowsB102();
  const prevE = cur102.find((x) => x.meterType === 'ELECTRICITY')?.previousReading;
  const prevW = cur102.find((x) => x.meterType === 'WATER')?.previousReading;
  check('MTR-01 B102 kỳ này: có chỉ số cũ, chưa ghi chỉ số mới, chưa có phiếu thay', Number.isInteger(prevE) && Number.isInteger(prevW) && cur102.every((x) => x.currentReading === null && x.replacement === null), cur102);
  const repl = (meterType, extra) => ({ roomId: b102, meterType, replacedOn: TODAY, oldFinalReading: 0, newStartReading: 0, reason: 'Công tơ hỏng, thay mới', ...extra });

  // Nước: đã ghi chỉ số kỳ này rồi mới phát hiện thay công tơ
  r = await manager.put('/meter-readings', { period: CUR, items: [{ roomId: b102, meterType: 'WATER', currentReading: prevW + 3 }] });
  check('MTR-02 ghi chỉ số nước B102 trước khi lập phiếu thay', r.status === 200, r.body);
  r = await accountant.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW + 2 }));
  check('MTR-03 Kế toán lập phiếu thay công tơ: 403', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await manager.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW - 1 }));
  check('MTR-03 chỉ số cuối công tơ cũ nhỏ hơn chỉ số cũ: 400 READING_DECREASED', r.status === 400 && hasDetail(r, 'oldFinalReading', 'READING_DECREASED'), r.body);
  r = await manager.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW + 2, replacedOn: addDays(TODAY, 1) }));
  check('MTR-03 ngày thay sau hôm nay: 400 DATE_IN_FUTURE', r.status === 400 && hasDetail(r, 'replacedOn', 'DATE_IN_FUTURE'), r.body);
  r = await manager.post('/meter-replacements', { ...repl('WATER', { oldFinalReading: prevW + 2 }), status: 'APPROVED' });
  check('MTR-03 trường lạ: 400', r.status === 400 && code(r) === 'VALIDATION_ERROR', r.body);
  r = await manager.post('/meter-replacements', repl('ELECTRICITY', { roomId: b101, replacedOn: `${PREV}-15`, oldFinalReading: 1360 }));
  check('MTR-03 kỳ đã phát hành hóa đơn: 409 METER_READING_LOCKED', r.status === 409 && code(r) === 'METER_READING_LOCKED', r.body);

  r = await ownerManager.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW + 2 }));
  const selfRepl = r.body?.data;
  notes = await approvalNotes(owner, selfRepl?.id);
  check('Thông báo Chủ nhà: phiếu thay công tơ chờ duyệt', notes.length === 1 && notes[0].type === 'APPROVAL_REQUESTED' && notes[0].relatedType === 'METER_REPLACEMENT', notes);
  check('Quản lý (không duyệt phiếu thay công tơ) và người lập không được báo', (await approvalNotes(manager, selfRepl?.id)).length === 0 && (await approvalNotes(ownerManager, selfRepl?.id)).length === 0);
  check('MTR-03 lập phiếu: 201 PENDING, kỳ theo ngày thay', r.status === 201 && selfRepl.status === 'PENDING' && selfRepl.period === CUR && selfRepl.roomCode === 'B102' && selfRepl.requestedBy?.fullName === 'Chủ nhà kiêm quản lý', r.body);
  r = await owner.get(`/audit-logs?action=METER_REPLACEMENT_CREATED&entityId=${selfRepl?.id}`);
  check('Nhật ký thay công tơ ghi ngày thay theo dạng Việt Nam', r.body.data?.[0]?.summary.endsWith(`ngày ${vnDueDate(TODAY)}`), r.body.data?.[0]);
  r = await manager.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW + 3 }));
  check('MTR-03 đã có phiếu chờ duyệt cùng phòng, công tơ, kỳ: 409 METER_REPLACEMENT_EXISTS', r.status === 409 && code(r) === 'METER_REPLACEMENT_EXISTS', r.body);
  r = await ownerManager.post(`/meter-replacements/${selfRepl?.id}/approve`, {});
  check('MTR-05 tự duyệt phiếu mình lập: 403 SELF_APPROVAL_NOT_ALLOWED', r.status === 403 && code(r) === 'SELF_APPROVAL_NOT_ALLOWED', r.body);
  r = await manager.post(`/meter-replacements/${selfRepl?.id}/approve`, {});
  check('MTR-05 Quản lý duyệt: 403 (chỉ Chủ nhà duyệt)', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await owner.post(`/meter-replacements/${selfRepl?.id}/reject`, {});
  check('MTR-06 từ chối không ghi lý do: 400', r.status === 400 && hasDetail(r, 'note'), r.body);
  r = await owner.post(`/meter-replacements/${selfRepl?.id}/reject`, { note: 'Sai chỉ số cuối' });
  notes = await approvalNotes(ownerManager, selfRepl?.id);
  check('Thông báo người lập: phiếu thay công tơ bị từ chối', notes.length === 1 && notes[0].type === 'APPROVAL_DECIDED' && notes[0].message.includes('Sai chỉ số cuối'), notes);
  check('MTR-06 từ chối: 200 REJECTED', r.status === 200 && r.body.data.status === 'REJECTED' && r.body.data.decisionNote === 'Sai chỉ số cuối' && r.body.data.decidedBy?.fullName === 'Chủ nhà', r.body);
  r = await owner.post(`/meter-replacements/${selfRepl?.id}/approve`, {});
  check('MTR-05 duyệt phiếu đã xử lý: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);

  r = await manager.post('/meter-replacements', repl('WATER', { oldFinalReading: prevW + 3, reason: 'Thay công tơ nước theo lịch kiểm định' }));
  const waterRepl = r.body?.data;
  check('MTR-03 lập lại sau khi phiếu cũ bị từ chối: 201', r.status === 201 && waterRepl.status === 'PENDING', r.body);
  r = await manager.post(`/contracts/${k2.id}/settlement-preview`, { endedOn: TODAY, finalReadings: readings(prevE + 100, 10) });
  check('CTR-08 có phiếu thay công tơ chờ duyệt: 400 METER_REPLACEMENT_PENDING', r.status === 400 && hasDetail(r, 'finalReadings', 'METER_REPLACEMENT_PENDING'), r.body);
  r = await owner.post(`/meter-replacements/${waterRepl?.id}/approve`, { note: 'Đã kiểm tra' });
  check('MTR-05 Chủ nhà duyệt: 200 APPROVED; chỉ số nước đã ghi của kỳ bị xóa để ghi lại', r.status === 200 && r.body.data.status === 'APPROVED' && r.body.data.readingCleared === true, r.body);
  cur102 = await rowsB102();
  const w102 = cur102.find((x) => x.meterType === 'WATER');
  check('MTR-01 dòng nước B102: chưa có chỉ số mới, kèm phiếu đã duyệt', w102?.currentReading === null && w102.replacement?.status === 'APPROVED' && w102.replacement.oldFinalReading === prevW + 3, w102);

  // Rút lại phiếu điện chờ duyệt: phiếu đã rút không giữ chỗ, các bước sau chạy với một phiếu WITHDRAWN cùng kỳ
  r = await manager.post('/meter-replacements', repl('ELECTRICITY', { oldFinalReading: prevE + 1, reason: 'Lập nhầm, sẽ rút lại' }));
  const elecDraft = r.body?.data;
  check('MTR-03 lập phiếu điện để rút: 201', r.status === 201 && elecDraft.status === 'PENDING', r.body);
  r = await dual.post(`/meter-replacements/${elecDraft?.id}/withdraw`);
  check('Rút phiếu thay công tơ của người khác: 403 NOT_REQUESTER', r.status === 403 && code(r) === 'NOT_REQUESTER', r.body);
  r = await owner.post(`/meter-replacements/${elecDraft?.id}/withdraw`);
  check('Chủ nhà gọi rút phiếu thay công tơ: 403 FORBIDDEN', r.status === 403 && code(r) === 'FORBIDDEN', r.body);
  r = await manager.post(`/meter-replacements/${elecDraft?.id}/withdraw`);
  check('Người lập rút phiếu thay công tơ: 200 WITHDRAWN', r.status === 200 && r.body.data.status === 'WITHDRAWN' && r.body.data.decidedBy?.fullName === 'Quản lý', r.body);
  r = await owner.post(`/meter-replacements/${elecDraft?.id}/approve`, {});
  check('Duyệt phiếu đã rút: 409 REQUEST_ALREADY_PROCESSED', r.status === 409 && code(r) === 'REQUEST_ALREADY_PROCESSED', r.body);
  cur102 = await rowsB102();
  check('MTR-01 dòng điện B102 không gắn phiếu đã rút', cur102.find((x) => x.meterType === 'ELECTRICITY')?.replacement === null, cur102);

  // Điện: lập phiếu trước khi ghi chỉ số; công tơ mới bắt đầu từ 5
  r = await manager.post('/meter-replacements', repl('ELECTRICITY', { oldFinalReading: prevE + 30, newStartReading: 5, reason: 'Công tơ quay vòng, thay mới' }));
  const elecRepl = r.body?.data;
  check('MTR-03 lập phiếu thay công tơ điện: 201', r.status === 201, r.body);
  r = await manager.put('/meter-readings', { period: CUR, items: [{ roomId: b102, meterType: 'ELECTRICITY', currentReading: 20 }] });
  check('MTR-02 phiếu thay công tơ chờ duyệt: 400 METER_REPLACEMENT_PENDING', r.status === 400 && hasDetail(r, 'items[0].currentReading', 'METER_REPLACEMENT_PENDING'), r.body);
  r = await manager.get(`/billing-periods/${curPeriodId}/preview`);
  const pend = r.body?.data?.rooms?.find((x) => x.roomCode === 'B102');
  check('BIL-04 phòng có phiếu thay công tơ chờ duyệt: SKIPPED, METER_REPLACEMENT_PENDING', pend?.status === 'SKIPPED' && pend.skipReasons.includes('METER_REPLACEMENT_PENDING'), pend);
  r = await owner.get('/meter-replacements?status=PENDING');
  check('MTR-04 danh sách chờ duyệt', r.status === 200 && r.body.data.some((x) => x.id === elecRepl?.id) && r.body.data.every((x) => x.status === 'PENDING'), r.body);
  r = await accountant.get(`/meter-replacements?roomId=${b102}&period=${CUR}`);
  check('MTR-04 lọc theo phòng, kỳ (Kế toán xem được)', r.status === 200 && r.body.data.length === 4 && r.body.meta.totalItems === 4, r.body);
  r = await owner.post(`/meter-replacements/${elecRepl?.id}/approve`, {});
  check('MTR-05 duyệt phiếu điện: chưa có chỉ số kỳ này nên không xóa gì', r.status === 200 && r.body.data.readingCleared === false, r.body);
  r = await owner.get('/audit-logs?action=METER_REPLACEMENT_APPROVED');
  check('Nhật ký METER_REPLACEMENT_APPROVED', r.status === 200 && r.body.data.some((a) => a.entityId === elecRepl?.id), r.body);
  const approvedLog = r.body.data?.find((a) => a.entityId === elecRepl?.id);
  check('Nhật ký duyệt thay công tơ ghi ngày thay theo dạng Việt Nam', approvedLog?.summary.endsWith(`ngày ${vnDueDate(elecRepl?.replacedOn ?? TODAY)}`), approvedLog);

  r = await manager.put('/meter-readings', { period: CUR, items: [{ roomId: b102, meterType: 'ELECTRICITY', currentReading: 3 }] });
  check('MTR-02 chỉ số mới nhỏ hơn chỉ số đầu công tơ mới: 400 READING_DECREASED', r.status === 400 && hasDetail(r, 'items[0].currentReading', 'READING_DECREASED'), r.body);
  r = await manager.put('/meter-readings', {
    period: CUR,
    items: [
      { roomId: b102, meterType: 'ELECTRICITY', currentReading: 20 },
      { roomId: b102, meterType: 'WATER', currentReading: 4 },
    ],
  });
  const savedE = r.body?.data?.find((x) => x.meterType === 'ELECTRICITY');
  const savedW = r.body?.data?.find((x) => x.meterType === 'WATER');
  check('MTR-02 ghi chỉ số công tơ mới: tiêu thụ = (cuối công tơ cũ - chỉ số cũ) + (chỉ số mới - đầu công tơ mới)', r.status === 200 && savedE?.previousReading === prevE && savedE.consumption === 30 + 15 && savedW?.consumption === 3 + 4, r.body);

  r = await manager.get(`/billing-periods/${curPeriodId}/preview`);
  const ready = r.body?.data?.rooms?.find((x) => x.roomCode === 'B102');
  const meterLines = (ready?.lines ?? []).filter((l) => l.calculationMethod === 'METER');
  const eOld = meterLines.find((l) => l.previousReading === prevE);
  const eNew = meterLines.find((l) => l.previousReading === 5);
  check(
    'BIL-04 tách dòng theo công tơ: công tơ cũ từ chỉ số cũ đến chỉ số cuối, công tơ mới từ chỉ số đầu đến chỉ số mới',
    ready?.status === 'READY' && meterLines.length === 4 &&
      eOld?.currentReading === prevE + 30 && eOld.quantity === 30 && eOld.description === 'Điện (công tơ cũ)' &&
      eNew?.currentReading === 20 && eNew.quantity === 15 && eNew.description === `Điện (công tơ mới từ ${vnDate(TODAY)})` && eNew.amount === 15 * 3456 &&
      meterLines.some((l) => l.previousReading === 0 && l.currentReading === 4 && l.amount === 4 * 25000),
    meterLines,
  );

  r = await manager.post(`/contracts/${k2.id}/settlement-preview`, { endedOn: TODAY, finalReadings: readings(18, 6) });
  check('CTR-08 chỉ số trả phòng nhỏ hơn chỉ số công tơ mới đã ghi: 400 READING_DECREASED', r.status === 400 && hasDetail(r, 'finalReadings', 'READING_DECREASED'), r.body);
  r = await manager.post(`/contracts/${k2.id}/settlement-preview`, { endedOn: TODAY, finalReadings: readings(25, 6) });
  const sLines = (r.body?.data?.lines ?? []).filter((l) => l.calculationMethod === 'METER');
  check(
    'CTR-08 thanh lý tách dòng theo công tơ: điện cũ đến cuối, mới 5 đến 25; nước cũ đến cuối, mới 0 đến 6',
    r.status === 200 && sLines.length === 4 &&
      sLines.some((l) => l.previousReading === prevE && l.currentReading === prevE + 30) &&
      sLines.some((l) => l.previousReading === 5 && l.currentReading === 25) &&
      sLines.some((l) => l.previousReading === prevW && l.currentReading === prevW + 3) &&
      sLines.some((l) => l.previousReading === 0 && l.currentReading === 6),
    r.body,
  );

  r = await manager.post(`/billing-periods/${curPeriodId}/issue`, { roomIds: [b102] }, { 'Idempotency-Key': key() });
  const issued102 = r.body?.data?.issued?.find((x) => x.roomCode === 'B102');
  check('BIL-05 phát hành B102 có thay công tơ', r.status === 200 && issued102, r.body);
  r = await accountant.get(`/invoices/${issued102?.id}`);
  check('Hóa đơn đã lưu đủ 4 dòng điện nước theo công tơ', r.body?.data?.lines?.filter((l) => l.calculationMethod === 'METER').length === 4, r.body?.data?.lines);
  r = await manager.post('/meter-replacements', repl('WATER', { oldFinalReading: 10, reason: 'Thay lần nữa' }));
  check('MTR-03 sau khi phát hành hóa đơn kỳ này: 409 METER_READING_LOCKED', r.status === 409 && code(r) === 'METER_READING_LOCKED', r.body);
  r = await manager.post(`/contracts/${k2.id}/settlement-preview`, { endedOn: TODAY, finalReadings: readings(25, 6) });
  check('CTR-08 sau khi kỳ có thay công tơ đã lập hóa đơn: tính tiếp từ chỉ số công tơ mới', r.status === 200 && r.body.data.lines.filter((l) => l.calculationMethod === 'METER').map((l) => `${l.previousReading}-${l.currentReading}`).join() === '20-25,4-6', r.body?.data?.lines);
  const next102 = await rowsB102(NEXT);
  check('MTR-01 kỳ sau: chỉ số cũ là chỉ số công tơ mới', next102.find((x) => x.meterType === 'ELECTRICITY')?.previousReading === 20 && next102.every((x) => x.replacement === null), next102);

  console.log('== Thay công tơ giữa hai hợp đồng trong cùng tháng');
  const b104 = await room('B104');
  r = await manager.post('/meter-replacements', { ...repl('ELECTRICITY', { oldFinalReading: 10 }), roomId: b104 });
  check('MTR-03 phòng không có hợp đồng hiệu lực vào ngày thay: 409 ROOM_NOT_OCCUPIED', r.status === 409 && code(r) === 'ROOM_NOT_OCCUPIED', r.body);
  if (TODAY === lastDay(CUR_START)) {
    console.log('  Bỏ qua: hôm nay là ngày cuối tháng, không có hợp đồng mới bắt đầu sau hôm nay trong tháng này');
  } else {
    r = await manager.post('/contracts', contract(b104, PREV_START, person('Vũ Văn S', '079000000051'), { initialReadings: readings(100, 10), tenantUsername: 'b104.old' }));
    const kOld = r.body?.data?.contract;
    check('Hợp đồng cũ B104', r.status === 201, r.body);
    r = await manager.post('/meter-replacements', { ...repl('ELECTRICITY', { oldFinalReading: 130, reason: 'Thay công tơ trước khi trả phòng' }), roomId: b104 });
    r = await owner.post(`/meter-replacements/${r.body?.data?.id}/approve`, {});
    check('Phiếu thay công tơ trong thời gian hợp đồng cũ: duyệt được', r.status === 200 && r.body.data.status === 'APPROVED', r.body);
    r = await manager.post(`/contracts/${kOld?.id}/end`, { endedOn: TODAY, finalReadings: readings(20, 12) }, { 'Idempotency-Key': key() });
    const tl104 = r.body?.data?.settlementInvoice;
    check('CTR-04 thanh lý hợp đồng cũ', r.status === 200 && tl104, r.body);
    r = await accountant.get(`/invoices/${tl104?.id}`);
    const tlMeter = (r.body?.data?.lines ?? []).filter((l) => l.calculationMethod === 'METER').map((l) => `${l.previousReading}-${l.currentReading}`).join();
    check('Hóa đơn thanh lý hợp đồng cũ tách dòng theo công tơ: 100-130, 0-20, nước 10-12', tlMeter === '100-130,0-20,10-12', tlMeter);

    r = await manager.post('/contracts', contract(b104, addDays(TODAY, 1), person('Đỗ Thị T', '079000000052'), { initialReadings: readings(25, 12), tenantUsername: 'b104.new' }));
    check('Hợp đồng mới B104 bắt đầu ngày mai, chỉ số bàn giao là của công tơ mới', r.status === 201, r.body);
    const e104 = (await manager.get(`/meter-readings?period=${CUR}`)).body.data.find((x) => x.roomCode === 'B104' && x.meterType === 'ELECTRICITY');
    check('MTR-01 hợp đồng mới: phiếu thay trước ngày bắt đầu không áp dụng, chỉ số cũ là chỉ số bàn giao', e104?.replacement === null && e104.previousReading === 25, e104);
    r = await manager.put('/meter-readings', {
      period: CUR,
      items: [
        { roomId: b104, meterType: 'ELECTRICITY', currentReading: 40 },
        { roomId: b104, meterType: 'WATER', currentReading: 15 },
      ],
    });
    check('MTR-02 hợp đồng mới ghi chỉ số như bình thường: tiêu thụ điện 15', r.status === 200 && r.body.data.find((x) => x.meterType === 'ELECTRICITY')?.consumption === 15, r.body);
    r = await manager.get(`/billing-periods/${curPeriodId}/preview`);
    const p104 = r.body?.data?.rooms?.find((x) => x.roomCode === 'B104');
    const m104 = (p104?.lines ?? []).filter((l) => l.calculationMethod === 'METER');
    check('BIL-04 hợp đồng mới: một dòng điện từ chỉ số bàn giao, không tách công tơ', p104?.status === 'READY' && m104.length === 2 && m104[0].previousReading === 25 && m104[0].quantity === 15 && m104[0].description === 'Điện', p104);
  }

  console.log('== RPT-04 Tỷ lệ và mốc hết hạn');
  const b126 = await room('B126');
  const b127 = await room('B127');
  const from = addDays(TODAY, -2);
  r = await manager.post('/contracts', contract(b126, from, person('Mẫu hết hạn hôm nay', '079000000261'), {
    endDate: TODAY, initialReadings: readings(10, 10), tenantUsername: 'b126.tenant',
  }));
  check('Tạo hợp đồng hết hạn hôm nay', r.status === 201, r.body);
  const todayContractId = r.body.data.contract.id;
  r = await manager.post('/contracts', contract(b127, from, person('Mẫu hết hạn sau 30 ngày', '079000000271'), {
    endDate: addDays(TODAY, 30), initialReadings: readings(10, 10), tenantUsername: 'b127.tenant',
  }));
  check('Tạo hợp đồng hết hạn sau 30 ngày', r.status === 201, r.body);
  const laterContractId = r.body.data.contract.id;
  r = await owner.get('/reports/occupancy');
  const report = r.body.data;
  check('RPT-04 mặc định gồm đúng mốc 30 ngày', r.status === 200
    && report.expiringContracts.some((c) => c.contractId === todayContractId)
    && report.expiringContracts.some((c) => c.contractId === laterContractId), r.body);
  const usable = report.totalRooms - report.maintenanceRooms;
  check('RPT-04 loại phòng bảo trì khỏi mẫu số', report.maintenanceRooms > 0
    && report.occupancyRate === Math.round((report.occupiedRooms / usable) * 10_000) / 10_000
    && report.vacantRooms + report.occupiedRooms === usable, r.body);
  r = await manager.get('/reports/occupancy?expiringWithinDays=0');
  check('RPT-04 mốc 0 chỉ lấy hợp đồng hết hạn hôm nay', r.status === 200
    && r.body.data.expiringContracts.some((c) => c.contractId === todayContractId)
    && r.body.data.expiringContracts.every((c) => c.endDate === TODAY), r.body);
  r = await manager.get('/reports/occupancy?expiringWithinDays=366');
  check('RPT-04 từ chối khoảng trên 365 ngày', r.status === 400, r.body);

  finish();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
