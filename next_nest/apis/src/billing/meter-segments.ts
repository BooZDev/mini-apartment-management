// Thay công tơ, công tơ quay vòng về 0 (MTR-03): tiêu thụ chia theo từng công tơ, mỗi công tơ một dòng hóa đơn

export type MeterChange = { replacedOn: string; oldFinalReading: number; newStartReading: number };

/** Một đoạn chỉ số trên cùng một công tơ; `installedOn` là ngày lắp công tơ, `null` với công tơ đầu. */
export type MeterSegment = { from: number; to: number; installedOn: string | null };

/** Từ chỉ số cũ đến chỉ số cuối của công tơ cũ, rồi từ chỉ số đầu của công tơ mới đến chỉ số mới. */
export function meterSegments(previous: number, current: number, changes: MeterChange[]): MeterSegment[] {
  const sorted = [...changes].sort((a, b) => a.replacedOn.localeCompare(b.replacedOn));
  const segments: MeterSegment[] = [];
  let from = previous;
  let installedOn: string | null = null;
  for (const change of sorted) {
    segments.push({ from, to: change.oldFinalReading, installedOn });
    from = change.newStartReading;
    installedOn = change.replacedOn;
  }
  segments.push({ from, to: current, installedOn });
  return segments;
}

/** Tổng tiêu thụ; `null` khi có đoạn chỉ số cuối nhỏ hơn chỉ số đầu. */
export function totalConsumption(segments: MeterSegment[]): number | null {
  if (segments.some((s) => s.to < s.from)) return null;
  return segments.reduce((sum, s) => sum + (s.to - s.from), 0);
}

/** Tên dòng hóa đơn: không thay công tơ thì giữ tên khoản thu. */
export function segmentDescription(name: string, segment: MeterSegment, count: number): string {
  if (count === 1) return name;
  if (segment.installedOn === null) return `${name} (công tơ cũ)`;
  return `${name} (công tơ mới từ ${segment.installedOn.split('-').reverse().join('/')})`;
}
