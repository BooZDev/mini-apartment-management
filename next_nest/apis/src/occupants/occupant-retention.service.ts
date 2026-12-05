import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { lockRow, selectOne, selectRows, updateReturning } from 'src/common/database/query.util';
import { vnToday } from 'src/common/utils/date.util';

// Trường cá nhân trong dữ liệu đề xuất của yêu cầu thay đổi người ở (TEN-07); họ tên, quan hệ giữ lại
const PROPOSED_PERSONAL_KEYS = ['dateOfBirth', 'gender', 'hometown', 'idNumber', 'phone', 'email', 'note'];

// Hợp đồng còn công nợ hai chiều: hóa đơn còn nợ, hoặc còn tiền trả thừa chưa hoàn (REF-01)
const OPEN_BALANCE = `(i.balance > 0 or i.refund_due > 0)`;

type DueOccupant = { id: string; full_name: string; last_move_out: string };
type Outcome = 'anonymized' | 'postponed' | 'skipped';

/**
 * BR-37: dữ liệu cá nhân của người đã rời đi giữ 1 năm kể từ ngày rời đi rồi ẩn đi.
 * Giữ họ tên để hóa đơn, phiếu thu cũ còn đọc được; dữ liệu tài chính không đổi.
 * Người đứng tên của hợp đồng còn công nợ thì hoãn đến khi thanh toán xong, để còn liên lạc.
 */
@Injectable()
export class OccupantRetentionService {
  private readonly logger = new Logger(OccupantRetentionService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  /** Ẩn những người mọi lần ở đều đã rời đi và lần rời đi gần nhất đã đủ 1 năm. Trả về số người đã ẩn, đã hoãn. */
  async anonymizeDue(today: string = vnToday()) {
    const due = await selectRows<DueOccupant>(
      this.dataSource.manager,
      `select o.id, o.full_name, max(co.move_out_date)::text as last_move_out
         from public.occupants o
         join public.contract_occupants co on co.occupant_id = o.id
        where not o.is_anonymized
        group by o.id
       having bool_and(co.move_out_date is not null)
          and (max(co.move_out_date) + interval '1 year')::date <= $1::date`,
      [today],
    );

    const result = { anonymized: 0, postponed: 0 };
    for (const occupant of due) {
      try {
        const outcome = await this.dataSource.transaction((manager) => this.anonymize(manager, occupant));
        if (outcome !== 'skipped') result[outcome]++;
      } catch (error) {
        this.logger.error(`Ẩn dữ liệu cá nhân lỗi, người ở ${occupant.id}`, (error as Error).stack);
      }
    }

    // Người được đề xuất thêm vào nhưng không vào ở (bị từ chối, chưa duyệt): xóa khi hợp đồng đã kết thúc
    // đủ 1 năm và hết công nợ
    await this.dataSource.query(
      `update public.tenant_requests t
          set proposed_data = t.proposed_data - $2::text[]
         from public.contracts c
        where c.id = t.contract_id
          and c.ended_on is not null
          and (c.ended_on + interval '1 year')::date <= $1::date
          and not exists (select 1 from public.invoices i where i.contract_id = c.id and ${OPEN_BALANCE})
          and t.proposed_data ?| $2::text[]`,
      [today, PROPOSED_PERSONAL_KEYS],
    );
    return result;
  }

  private async anonymize(manager: EntityManager, occupant: DueOccupant): Promise<Outcome> {
    // Khóa hồ sơ: không ẩn song song với OCC-04, kiểm tra lại sau khi khóa
    if (!(await lockRow(manager, 'occupants', occupant.id))) return 'skipped';
    const row = await selectOne<{ id_number: string | null; user_id: string | null; is_anonymized: boolean }>(
      manager,
      `select id_number, user_id, is_anonymized from public.occupants where id = $1`,
      [occupant.id],
    );
    if (!row || row.is_anonymized) return 'skipped';

    // Người đứng tên của hợp đồng còn công nợ: hoãn, lần chạy sau khi thanh toán xong thì ẩn
    const openBalance = await selectOne(
      manager,
      `select 1 from public.contract_occupants co
         join public.invoices i on i.contract_id = co.contract_id
        where co.occupant_id = $1 and co.is_primary and ${OPEN_BALANCE}
        limit 1`,
      [occupant.id],
    );
    if (openBalance) return 'postponed';

    // Bản chép trong yêu cầu thay đổi người ở: yêu cầu sửa trỏ thẳng tới người này,
    // yêu cầu thêm người nhận theo CCCD trong các hợp đồng người này từng ở
    const requests = await updateReturning<{ id: string }>(
      manager,
      `update public.tenant_requests t
          set proposed_data = t.proposed_data - $3::text[]
        where t.proposed_data ?| $3::text[]
          and (t.target_occupant_id = $1
               or (t.occupant_change_action = 'ADD'
                   and t.proposed_data->>'idNumber' = $2
                   and t.contract_id in (select contract_id from public.contract_occupants where occupant_id = $1)))
        returning t.id`,
      [occupant.id, row.id_number, PROPOSED_PERSONAL_KEYS],
    );

    await manager.query(
      `update public.occupants
          set date_of_birth = null, gender = null, hometown = null, id_number = null,
              phone = null, email = null, note = null, is_anonymized = true, anonymized_at = now()
        where id = $1`,
      [occupant.id],
    );
    // Tài khoản người thuê chép SĐT, email của người đứng tên khi lập hợp đồng (CTR-02). Tên đăng nhập
    // thường là SĐT (CTR-09 gợi ý theo SĐT) nên đổi sang tên ẩn danh theo mã tài khoản, không trùng ai
    if (row.user_id) {
      await manager.query(
        `update public.users
            set username = 'andanh.' || replace(id::text, '-', ''), phone = null, email = null
          where id = $1`,
        [row.user_id],
      );
      // US-34: hộp thư thử nghiệm chép email người nhận của từng thông báo, xóa cùng tài khoản
      await manager.query(
        `delete from public.notification_email_captures c
          using public.notifications n
          where n.id = c.notification_id and n.user_id = $1`,
        [row.user_id],
      );
    }

    await this.auditLogsService.logSystem(manager, {
      action: 'PERSONAL_DATA_ANONYMIZED',
      entityType: 'OCCUPANT',
      entityId: occupant.id,
      summary: `Ẩn dữ liệu cá nhân của ${occupant.full_name}, rời đi ngày ${occupant.last_move_out}`,
      after: { lastMoveOutDate: occupant.last_move_out, tenantAccount: row.user_id !== null, requests: requests.length },
    });
    return 'anonymized';
  }
}
