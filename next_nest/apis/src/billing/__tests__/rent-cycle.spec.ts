import { cyclesDue, isPrepaidDay, monthlyRentDays, monthsOf, prepaidCycles, rentSegments, segmentCycles } from '../rent-cycle';

const P102 = { startDate: '2026-11-20', endDate: '2027-11-19', monthlyRent: 3000000, rentCycleMonths: 3 };

describe('rent-cycle', () => {
  it('chu kỳ theo tháng dương lịch, tháng lẻ ngày tính theo ngày (ví dụ P102 của đặc tả mục 5.8)', () => {
    const cycles = segmentCycles(rentSegments(P102, [])[0]);
    expect(cycles.map((c) => [c.from, c.to, c.total])).toEqual([
      ['2026-11-20', '2027-01-31', 7100000],
      ['2027-02-01', '2027-04-30', 9000000],
      ['2027-05-01', '2027-07-31', 9000000],
      ['2027-08-01', '2027-10-31', 9000000],
      ['2027-11-01', '2027-11-19', 1900000],
    ]);
    expect(cycles.reduce((sum, c) => sum + c.total, 0)).toBe(36000000);
    expect(cycles[0].months[0]).toEqual({
      period: '2026-11',
      from: '2026-11-20',
      to: '2026-11-30',
      days: { charged: 11, inPeriod: 30 },
      amount: 1100000,
    });
    expect(cycles[0].months[1].days).toBeNull();
  });

  it('bắt đầu ngày 1: chu kỳ đầu đủ N tháng', () => {
    const cycles = segmentCycles({ from: '2027-01-01', to: '2027-12-31', cycleMonths: 6, rent: 3500000 });
    expect(cycles.map((c) => [c.from, c.to, c.total])).toEqual([
      ['2027-01-01', '2027-06-30', 21000000],
      ['2027-07-01', '2027-12-31', 21000000],
    ]);
  });

  it('gia hạn mở đoạn mới với giá và chu kỳ mới; đoạn cũ dừng ở ngày kết thúc cũ', () => {
    const segments = rentSegments(
      { startDate: '2026-01-01', endDate: '2027-12-31', monthlyRent: 3000000, rentCycleMonths: 1 },
      [
        {
          effectiveFrom: '2027-01-01',
          previousEndDate: '2026-12-31',
          newEndDate: '2027-12-31',
          monthlyRent: 3500000,
          rentCycleMonths: 6,
        },
      ],
    );
    expect(segments).toEqual([
      { from: '2026-01-01', to: '2026-12-31', cycleMonths: 1, rent: 3000000 },
      { from: '2027-01-01', to: '2027-12-31', cycleMonths: 6, rent: 3500000 },
    ]);
    expect(prepaidCycles(segments).map((c) => c.from)).toEqual(['2027-01-01', '2027-07-01']);
  });

  it('lần gia hạn không ghi giá, chu kỳ thì giữ của đoạn trước', () => {
    const segments = rentSegments(P102, [
      { effectiveFrom: '2027-11-20', previousEndDate: '2027-11-19', newEndDate: '2028-11-19', monthlyRent: null, rentCycleMonths: null },
    ]);
    expect(segments[1]).toEqual({ from: '2027-11-20', to: '2028-11-19', cycleMonths: 3, rent: 3000000 });
    // Chu kỳ cuối của đoạn cũ dừng ở 19/11, chu kỳ đầu của đoạn mới từ 20/11 đến hết tháng 1
    expect(prepaidCycles(segments).map((c) => [c.from, c.to]).slice(4, 6)).toEqual([
      ['2027-11-01', '2027-11-19'],
      ['2027-11-20', '2028-01-31'],
    ]);
  });

  it('ngày thuộc đoạn chu kỳ từ 2 tháng là ngày đã thu trước; ngoài hợp đồng thì không', () => {
    const segments = rentSegments(P102, []);
    expect(isPrepaidDay(segments, '2026-11-19')).toBe(false);
    expect(isPrepaidDay(segments, '2026-11-20')).toBe(true);
    expect(isPrepaidDay(segments, '2027-11-19')).toBe(true);
    expect(isPrepaidDay(segments, '2027-11-20')).toBe(false);
  });

  it('hóa đơn tháng chỉ tính tiền phòng những ngày không thu trước', () => {
    const cycleSegments = rentSegments(P102, []);
    // Tháng nằm trọn trong đoạn chu kỳ: không có tiền phòng
    expect(monthlyRentDays(cycleSegments, '2026-12-01', '2026-12-31')).toEqual({ days: 0, total: 31, rent: null });
    // Ở quá ngày kết thúc mà chưa thanh lý: những ngày đó tính ở hóa đơn tháng
    expect(monthlyRentDays(cycleSegments, '2027-11-01', '2027-11-30')).toEqual({ days: 11, total: 30, rent: 3000000 });

    // Gia hạn đổi chu kỳ 1 sang 3 giữa tháng: tiền phòng tháng đó chỉ tính 19 ngày của đoạn chu kỳ 1
    const switched = rentSegments({ ...P102, rentCycleMonths: 1 }, [
      { effectiveFrom: '2027-11-20', previousEndDate: '2027-11-19', newEndDate: '2028-11-19', monthlyRent: 3200000, rentCycleMonths: 3 },
    ]);
    expect(monthlyRentDays(switched, '2027-11-01', '2027-11-30')).toEqual({ days: 19, total: 30, rent: 3000000 });

    // Hợp đồng chu kỳ 1 tháng: mọi ngày đều tính ở hóa đơn tháng
    const monthly = rentSegments({ ...P102, rentCycleMonths: 1 }, []);
    expect(monthlyRentDays(monthly, '2026-11-20', '2026-11-30')).toEqual({ days: 11, total: 11, rent: 3000000 });
  });

  it('chu kỳ cần lập hóa đơn: trước 5 ngày, bỏ chu kỳ đã qua trước ngày nhập', () => {
    const segments = rentSegments(P102, []);
    // Nhập ngày 15/11/2026: chỉ chu kỳ đầu
    expect(cyclesDue(segments, '2026-11-15', '2026-11-15').map((c) => c.from)).toEqual(['2026-11-20']);
    // 27/01/2027 là 5 ngày trước chu kỳ 2
    expect(cyclesDue(segments, '2027-01-26', '2026-11-15').map((c) => c.from)).toEqual(['2026-11-20']);
    expect(cyclesDue(segments, '2027-01-27', '2026-11-15').map((c) => c.from)).toEqual(['2026-11-20', '2027-02-01']);
    // Nhập muộn ngày 10/03/2027: chu kỳ 1 đã qua, chu kỳ 2 đang diễn ra
    expect(cyclesDue(segments, '2027-03-10', '2027-03-10').map((c) => c.from)).toEqual(['2027-02-01']);
  });

  it('tiền phòng của một khoảng ngày (ví dụ CTR-08 của đặc tả: chưa ở từ 16/03 đến 30/04/2027)', () => {
    const months = monthsOf('2027-03-16', '2027-04-30', 3000000);
    expect(months.map((m) => m.amount)).toEqual([1548387, 3000000]);
    expect(months.reduce((sum, m) => sum + m.amount, 0)).toBe(4548387);
  });
});

describe('US-21: biên chu kỳ thu tiền phòng', () => {
  it('chu kỳ 1 tháng không tạo hóa đơn tiền phòng riêng', () => {
    const segments = rentSegments({ ...P102, rentCycleMonths: 1 }, []);
    expect(prepaidCycles(segments)).toEqual([]);
    expect(cyclesDue(segments, '2027-11-19', '2026-11-20')).toEqual([]);
  });

  it('chu kỳ 12 tháng dừng ở cuối hợp đồng và tính tháng 2 nhuận theo 29 ngày', () => {
    const segments = rentSegments({
      startDate: '2028-02-15', endDate: '2028-04-10', monthlyRent: 2900000, rentCycleMonths: 12,
    }, []);
    const cycles = prepaidCycles(segments);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]).toMatchObject({
      from: '2028-02-15',
      to: '2028-04-10',
      months: [
        { period: '2028-02', days: { charged: 15, inPeriod: 29 }, amount: 1500000 },
        { period: '2028-03', days: null, amount: 2900000 },
        { period: '2028-04', days: { charged: 10, inPeriod: 30 }, amount: 966667 },
      ],
      total: 5366667,
    });
  });

  it('gia hạn về chu kỳ 1 tháng thì tiền phòng trở lại hóa đơn tháng đúng ngày hiệu lực', () => {
    const segments = rentSegments(P102, [{
      effectiveFrom: '2027-11-20', previousEndDate: '2027-11-19',
      newEndDate: '2028-11-19', monthlyRent: 3300000, rentCycleMonths: 1,
    }]);
    expect(isPrepaidDay(segments, '2027-11-19')).toBe(true);
    expect(isPrepaidDay(segments, '2027-11-20')).toBe(false);
    expect(monthlyRentDays(segments, '2027-11-01', '2027-11-30')).toEqual({ days: 11, total: 30, rent: 3300000 });
  });
});
