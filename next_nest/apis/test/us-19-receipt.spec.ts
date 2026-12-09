import type { EntityManager } from 'typeorm';
import { loadReceipt } from 'src/payments/payment-view';

describe('US-19: dữ liệu biên lai', () => {
  const receipt = {
    receipt_number: 'BL-202612-0001',
    building_name: 'Tòa nhà thử',
    room_code: 'P101',
    invoice_id: 'invoice-1',
    invoice_code: 'HD-202612-P101',
    period: '2026-12',
    amount_due: 3361000,
    amount: 125000,
    paid_to_date: 125000,
    method: 'CASH',
    paid_on: '2026-12-05',
    payer_name: 'Người nộp',
    recorded_by_name: 'Kế toán',
    status: 'VALID',
  };

  it.each([
    ['VALID', 125000, 125000, 3236000],
    ['VALID', 3236000, 3361000, 0],
    ['CANCELLED', 125000, 125000, 3236000],
  ])('trả biên lai %s cho lần nộp %i đồng', async (status, amount, paidToDate, balanceAfter) => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ ...receipt, status, amount, paid_to_date: paidToDate }])
      .mockResolvedValueOnce([{ description: 'Tiền phòng', amount: 3361000 }]);
    const manager = { query } as unknown as EntityManager;

    await expect(loadReceipt(manager, 'payment-1')).resolves.toMatchObject({
      receiptNumber: receipt.receipt_number,
      roomCode: 'P101',
      period: '2026-12',
      lines: [{ description: 'Tiền phòng', amount: 3361000 }],
      amountDue: 3361000,
      status,
      amount,
      paidToDate,
      balanceAfter,
    });
    expect(query).toHaveBeenNthCalledWith(1, expect.any(String), ['payment-1']);
    expect(query).toHaveBeenNthCalledWith(2, expect.any(String), ['invoice-1']);
  });

  it('giới hạn truy vấn theo hợp đồng của người thuê và trả 404 khi không tìm thấy', async () => {
    const query = jest.fn().mockResolvedValueOnce([]);
    const manager = { query } as unknown as EntityManager;
    await expect(loadReceipt(manager, 'payment-1', 'tenant-contract')).rejects.toMatchObject({
      code: 'RESOURCE_NOT_FOUND',
    });
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('and x.contract_id = $2'), ['payment-1', 'tenant-contract']);
  });
});
