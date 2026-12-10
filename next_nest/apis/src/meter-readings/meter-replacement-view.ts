import { toVnDateTime } from 'src/common/utils/date.util';
import { MeterType } from 'src/contracts/enums/contract.enum';

export type MeterReplacementRow = {
  id: string;
  room_id: string;
  room_code: string;
  meter_type: MeterType;
  replaced_on: string;
  period: string;
  old_final_reading: number;
  new_start_reading: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
  requested_by: string;
  requested_by_name: string;
  requested_at: Date;
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: Date | null;
  decision_note: string | null;
  total?: number;
};

export const METER_REPLACEMENT_SELECT = `
  select m.id, m.room_id, r.code as room_code, m.meter_type, m.replaced_on, m.period,
         m.old_final_reading, m.new_start_reading, m.reason, m.status,
         m.requested_by, ru.full_name as requested_by_name, m.requested_at,
         m.decided_by, du.full_name as decided_by_name, m.decided_at, m.decision_note
    from public.meter_replacements m
    join public.rooms r on r.id = m.room_id
    join public.users ru on ru.id = m.requested_by
    left join public.users du on du.id = m.decided_by`;

export function toMeterReplacement(r: MeterReplacementRow) {
  return {
    id: r.id,
    roomId: r.room_id,
    roomCode: r.room_code,
    meterType: r.meter_type,
    replacedOn: r.replaced_on,
    period: r.period,
    oldFinalReading: r.old_final_reading,
    newStartReading: r.new_start_reading,
    reason: r.reason,
    status: r.status,
    requestedBy: { id: r.requested_by, fullName: r.requested_by_name },
    requestedAt: toVnDateTime(r.requested_at),
    decidedBy: r.decided_by ? { id: r.decided_by, fullName: r.decided_by_name } : null,
    decidedAt: toVnDateTime(r.decided_at),
    decisionNote: r.decision_note,
  };
}
