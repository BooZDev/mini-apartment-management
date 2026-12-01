// Tiền phòng thu trước theo chu kỳ nhiều tháng (BR-26, đặc tả API mục 5.8). Chỉ là phép tính, không đọc CSDL.
import { addDays, addPeriods, daysBetween, daysInPeriod, firstDayOf, lastDayOf, periodOf } from 'src/common/utils/date.util';
import { lineAmount } from './billing-math';

/** Một đoạn của hợp đồng: đoạn gốc, hoặc một lần gia hạn; giá thuê và chu kỳ không đổi trong đoạn. */
export type RentSegment = { from: string; to: string; cycleMonths: number; rent: number };

export type CycleMonth = {
  period: string;
  from: string;
  to: string;
  // null khi trọn tháng
  days: { charged: number; inPeriod: number } | null;
  amount: number;
};

export type RentCycle = { from: string; to: string; rent: number; months: CycleMonth[]; total: number };

export type RenewalSegmentInput = {
  effectiveFrom: string;
  previousEndDate: string;
  newEndDate: string;
  monthlyRent: number | null;
  rentCycleMonths: number | null;
};

/** Các đoạn của hợp đồng theo thứ tự; lần gia hạn không ghi giá, chu kỳ thì giữ của đoạn trước. */
export function rentSegments(
  contract: { startDate: string; endDate: string; monthlyRent: number; rentCycleMonths: number },
  renewals: RenewalSegmentInput[],
): RentSegment[] {
  const sorted = [...renewals].sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1));
  const segments: RentSegment[] = [
    {
      from: contract.startDate,
      to: sorted[0]?.previousEndDate ?? contract.endDate,
      cycleMonths: contract.rentCycleMonths,
      rent: contract.monthlyRent,
    },
  ];
  sorted.forEach((renewal, index) => {
    const previous = segments[segments.length - 1];
    segments.push({
      from: renewal.effectiveFrom,
      to: sorted[index + 1]?.previousEndDate ?? renewal.newEndDate,
      cycleMonths: renewal.rentCycleMonths ?? previous.cycleMonths,
      rent: renewal.monthlyRent ?? previous.rent,
    });
  });
  return segments;
}

/**
 * Chu kỳ trong một đoạn: chu kỳ đầu từ ngày bắt đầu đoạn đến hết tháng thứ N (tính cả tháng bắt đầu),
 * các chu kỳ sau từ ngày 1, mỗi chu kỳ N tháng, chu kỳ cuối dừng ở ngày kết thúc của đoạn.
 */
export function segmentCycles(segment: RentSegment): RentCycle[] {
  const cycles: RentCycle[] = [];
  let from = segment.from;
  while (from <= segment.to) {
    const lastMonthEnd = lastDayOf(addPeriods(periodOf(from), segment.cycleMonths - 1));
    const to = lastMonthEnd < segment.to ? lastMonthEnd : segment.to;
    const months = monthsOf(from, to, segment.rent);
    cycles.push({ from, to, rent: segment.rent, months, total: months.reduce((sum, m) => sum + m.amount, 0) });
    from = addDays(to, 1);
  }
  return cycles;
}

/** Các chu kỳ thu trước của hợp đồng: chỉ đoạn có chu kỳ từ 2 tháng. */
export function prepaidCycles(segments: RentSegment[]): RentCycle[] {
  return segments.filter((s) => s.cycleMonths >= 2).flatMap(segmentCycles);
}

/** Ngày thuộc đoạn có chu kỳ từ 2 tháng: tiền phòng ngày đó nằm trên hóa đơn chu kỳ. */
export function isPrepaidDay(segments: RentSegment[], date: string): boolean {
  return segments.some((s) => s.cycleMonths >= 2 && s.from <= date && date <= s.to);
}

/**
 * Trong khoảng [from, to]: số ngày tính tiền phòng ở hóa đơn tháng (không thu trước), tổng số ngày,
 * và giá thuê áp cho những ngày đó. Ngày sau khi hợp đồng hết hạn mà chưa thanh lý tính theo giá đoạn cuối.
 */
export function monthlyRentDays(segments: RentSegment[], from: string, to: string) {
  let days = 0;
  let rent: number | null = null;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (isPrepaidDay(segments, d)) continue;
    days++;
    if (rent === null) {
      const segment = segments.find((s) => s.from <= d && d <= s.to) ?? segments[segments.length - 1];
      rent = segment.rent;
    }
  }
  return { days, total: daysBetween(from, to), rent };
}

/**
 * Chu kỳ cần có hóa đơn tính đến hôm nay: bắt đầu không sau hôm nay cộng 5 ngày, và kết thúc không
 * trước ngày nhập hợp đồng (chu kỳ đã qua trước ngày nhập coi như đã thu ngoài hệ thống).
 */
export function cyclesDue(segments: RentSegment[], today: string, importedOn: string): RentCycle[] {
  const until = addDays(today, 5);
  return prepaidCycles(segments).filter((c) => c.from <= until && c.to >= importedOn);
}

/** Tiền phòng từng tháng của khoảng [from, to] theo một giá thuê; tháng không trọn tính theo ngày. */
export function monthsOf(from: string, to: string, rent: number): CycleMonth[] {
  const months: CycleMonth[] = [];
  for (let period = periodOf(from); period <= periodOf(to); period = addPeriods(period, 1)) {
    const start = from > firstDayOf(period) ? from : firstDayOf(period);
    const end = to < lastDayOf(period) ? to : lastDayOf(period);
    const charged = daysBetween(start, end);
    const days = charged === daysInPeriod(period) ? null : { charged, inPeriod: daysInPeriod(period) };
    months.push({ period, from: start, to: end, days, amount: lineAmount(1, rent, days?.charged ?? null, days?.inPeriod ?? null) });
  }
  return months;
}
