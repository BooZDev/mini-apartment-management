import { meterSegments, segmentDescription, totalConsumption } from '../meter-segments';

describe('meter-segments', () => {
  it('không thay công tơ: một đoạn từ chỉ số cũ đến chỉ số mới', () => {
    expect(meterSegments(1250, 1350, [])).toEqual([{ from: 1250, to: 1350, installedOn: null }]);
  });

  it('thay công tơ trong kỳ: đoạn công tơ cũ đến chỉ số cuối, đoạn công tơ mới từ chỉ số đầu', () => {
    const segments = meterSegments(1250, 45, [{ replacedOn: '2027-03-15', oldFinalReading: 1310, newStartReading: 0 }]);
    expect(segments).toEqual([
      { from: 1250, to: 1310, installedOn: null },
      { from: 0, to: 45, installedOn: '2027-03-15' },
    ]);
    expect(totalConsumption(segments)).toBe(105);
  });

  it('công tơ quay vòng về 0 ghi như thay công tơ: cuối là số lớn nhất, đầu là 0', () => {
    const segments = meterSegments(99950, 30, [{ replacedOn: '2027-03-20', oldFinalReading: 99999, newStartReading: 0 }]);
    expect(totalConsumption(segments)).toBe(79);
  });

  it('nhiều lần thay (thanh lý gộp nhiều kỳ): xếp theo ngày thay', () => {
    const segments = meterSegments(100, 50, [
      { replacedOn: '2027-04-10', oldFinalReading: 30, newStartReading: 5 },
      { replacedOn: '2027-03-01', oldFinalReading: 160, newStartReading: 0 },
    ]);
    expect(segments).toEqual([
      { from: 100, to: 160, installedOn: null },
      { from: 0, to: 30, installedOn: '2027-03-01' },
      { from: 5, to: 50, installedOn: '2027-04-10' },
    ]);
    expect(totalConsumption(segments)).toBe(60 + 30 + 45);
  });

  it('đoạn có chỉ số cuối nhỏ hơn chỉ số đầu: tổng tiêu thụ không tính được', () => {
    expect(totalConsumption(meterSegments(1250, 45, [{ replacedOn: '2027-03-15', oldFinalReading: 1200, newStartReading: 0 }]))).toBeNull();
    expect(totalConsumption(meterSegments(1250, 3, [{ replacedOn: '2027-03-15', oldFinalReading: 1310, newStartReading: 5 }]))).toBeNull();
    expect(totalConsumption(meterSegments(1250, 1200, []))).toBeNull();
  });

  it('tên dòng hóa đơn: một đoạn giữ tên khoản thu; nhiều đoạn ghi công tơ cũ, công tơ mới kèm ngày thay', () => {
    const one = meterSegments(1, 2, []);
    expect(segmentDescription('Tiền điện', one[0], one.length)).toBe('Tiền điện');
    const two = meterSegments(1250, 45, [{ replacedOn: '2027-03-15', oldFinalReading: 1310, newStartReading: 0 }]);
    expect(segmentDescription('Tiền điện', two[0], two.length)).toBe('Tiền điện (công tơ cũ)');
    expect(segmentDescription('Tiền điện', two[1], two.length)).toBe('Tiền điện (công tơ mới từ 15/03/2027)');
  });
});
