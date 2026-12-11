import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { Role } from 'src/auth/enums/role.enum';
import { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { METER_LABELS } from 'src/billing/billing.types';
import { DetailCode } from 'src/common/constants/error-codes';
import { RequestContext } from 'src/common/decorators/request-context.decorator';
import { lockRow, selectOne, selectRows, updateReturning, WhereBuilder } from 'src/common/database/query.util';
import { ApproveDto, RejectDto } from 'src/common/dto/decision.dto';
import { Paginated } from 'src/common/dto/paginated.dto';
import { AppException } from 'src/common/exceptions/app.exception';
import { periodOf, previousPeriod, toVnDate } from 'src/common/utils/date.util';
import { MeterType } from 'src/contracts/enums/contract.enum';
import { decisionNotification } from 'src/notifications/approval-notification';
import { NotificationType } from 'src/notifications/enums/notification-type.enum';
import { NotificationsService } from 'src/notifications/notifications.service';
import { CreateMeterReplacementDto, FindMeterReplacementsDto } from './dto/meter-replacement.dto';
import { METER_REPLACEMENT_SELECT, MeterReplacementRow, toMeterReplacement } from './meter-replacement-view';
import { initialReading } from './meter-readings.service';

@Injectable()
export class MeterReplacementsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly calculator: BillingCalculatorService,
    private readonly auditLogsService: AuditLogsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // MTR-03 Lập phiếu thay công tơ: chưa duyệt thì chưa ghi được chỉ số kỳ đó, chưa lập được hóa đơn của phòng
  create(dto: CreateMeterReplacementDto, ctx: RequestContext) {
    return this.dataSource.transaction(async (manager) => {
      // Khóa phòng: không lập song song với phát hành hóa đơn của phòng (BIL-05)
      if (!(await lockRow(manager, 'rooms', dto.roomId))) throw new AppException('RESOURCE_NOT_FOUND');
      const period = periodOf(dto.replacedOn);
      await this.assertNotBilled(manager, dto.roomId, period, dto.replacedOn);
      // Phiếu chỉ áp cho hợp đồng đang hiệu lực vào ngày thay; phòng trống thì chỉ số bàn giao của
      // hợp đồng sau đã là chỉ số của công tơ mới
      const occupied = await selectOne(
        manager,
        `select 1 from public.contracts where room_id = $1 and ended_on is null and start_date <= $2::date limit 1`,
        [dto.roomId, dto.replacedOn],
      );
      if (!occupied) throw new AppException('ROOM_NOT_OCCUPIED');

      const previous = await this.previousReading(manager, dto.roomId, dto.meterType, period);
      if (previous !== null && dto.oldFinalReading < previous) {
        throw AppException.field(
          'oldFinalReading',
          DetailCode.READING_DECREASED,
          `Chỉ số cuối công tơ cũ nhỏ hơn chỉ số cũ của kỳ (${previous})`,
        );
      }

      // UK-20: đã có phiếu chờ duyệt hoặc đã duyệt cùng phòng, công tơ, kỳ -> METER_REPLACEMENT_EXISTS
      const row = await selectOne<{ id: string }>(
        manager,
        `insert into public.meter_replacements
           (room_id, meter_type, replaced_on, period, old_final_reading, new_start_reading, reason, requested_by)
         values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
        [dto.roomId, dto.meterType, dto.replacedOn, period, dto.oldFinalReading, dto.newStartReading, dto.reason, ctx.user.id],
      );
      const created = await this.findOne(manager, row!.id);
      await this.auditLogsService.log(manager, ctx, {
        action: 'METER_REPLACEMENT_CREATED',
        entityType: 'METER_REPLACEMENT',
        entityId: created.id,
        summary: `Lập phiếu thay công tơ ${METER_LABELS[dto.meterType]} phòng ${created.roomCode} ngày ${toVnDate(dto.replacedOn)}`,
        after: {
          roomCode: created.roomCode,
          meterType: dto.meterType,
          replacedOn: dto.replacedOn,
          oldFinalReading: dto.oldFinalReading,
          newStartReading: dto.newStartReading,
          reason: dto.reason,
        },
      });
      // Chỉ Chủ nhà duyệt phiếu thay công tơ (MTR-05)
      await this.notificationsService.createForRoles(manager, [Role.OWNER], ctx.user.id, {
        type: NotificationType.APPROVAL_REQUESTED,
        title: `Phiếu thay công tơ phòng ${created.roomCode} chờ duyệt`,
        message: `${ctx.user.fullName} lập phiếu thay công tơ ${METER_LABELS[dto.meterType].toLowerCase()} ngày ${toVnDate(dto.replacedOn)}. Lý do: ${dto.reason}`,
        relatedType: 'METER_REPLACEMENT',
        relatedId: created.id,
      });
      return created;
    });
  }

  // MTR-04 Danh sách phiếu thay công tơ
  async findAll(query: FindMeterReplacementsDto) {
    const where = new WhereBuilder();
    if (query.status) where.add('m.status = ?', query.status);
    if (query.roomId) where.add('m.room_id = ?', query.roomId);
    if (query.period) where.add('m.period = ?', query.period);
    if (query.meterType) where.add('m.meter_type = ?', query.meterType);
    const limit = where.param(query.pageSize);
    const offset = where.param((query.page - 1) * query.pageSize);
    const rows = await selectRows<MeterReplacementRow>(
      this.dataSource.manager,
      `select x.*, count(*) over () as total from (${METER_REPLACEMENT_SELECT} ${where.sql}) x
        order by x.requested_at desc, x.id limit ${limit} offset ${offset}`,
      where.params,
    );
    return new Paginated(rows.map(toMeterReplacement), query.page, query.pageSize, rows[0]?.total ?? 0);
  }

  // MTR-05 Duyệt phiếu: chỉ số kỳ đó ghi trước khi có phiếu là của công tơ cũ, bị xóa để ghi lại
  async approve(id: string, dto: ApproveDto, ctx: RequestContext) {
    const { replacement, readingCleared } = await this.decide(id, 'APPROVED', dto.note ?? null, ctx);
    return { ...replacement, readingCleared };
  }

  // MTR-06 Từ chối phiếu
  async reject(id: string, dto: RejectDto, ctx: RequestContext) {
    return (await this.decide(id, 'REJECTED', dto.note, ctx)).replacement;
  }

  // Quản lý lập phiếu rút lại phiếu còn chờ duyệt; kỳ đó ghi chỉ số, lập hóa đơn lại như bình thường
  withdraw(id: string, ctx: RequestContext) {
    return this.dataSource.transaction(async (manager) => {
      const target = await selectOne<{ room_id: string }>(manager, `select room_id from public.meter_replacements where id = $1`, [id]);
      if (!target) throw new AppException('RESOURCE_NOT_FOUND');
      // Cùng thứ tự khóa với MTR-03, MTR-05: phòng rồi phiếu
      await lockRow(manager, 'rooms', target.room_id);
      await lockRow(manager, 'meter_replacements', id);
      const replacement = await this.findOne(manager, id);
      if (replacement.status !== 'PENDING') throw new AppException('REQUEST_ALREADY_PROCESSED');
      if (replacement.requestedBy.id !== ctx.user.id) throw new AppException('NOT_REQUESTER');

      await manager.query(
        `update public.meter_replacements set status = 'WITHDRAWN', decided_by = $2, decided_at = now() where id = $1`,
        [id, ctx.user.id],
      );
      await this.auditLogsService.log(manager, ctx, {
        action: 'METER_REPLACEMENT_WITHDRAWN',
        entityType: 'METER_REPLACEMENT',
        entityId: id,
        summary: `Rút lại phiếu thay công tơ ${METER_LABELS[replacement.meterType]} phòng ${replacement.roomCode} ngày ${toVnDate(replacement.replacedOn)}`,
        before: { status: 'PENDING' },
        after: { status: 'WITHDRAWN' },
      });
      return this.findOne(manager, id);
    });
  }

  private decide(id: string, status: 'APPROVED' | 'REJECTED', note: string | null, ctx: RequestContext) {
    return this.dataSource.transaction(async (manager) => {
      const target = await selectOne<{ room_id: string }>(manager, `select room_id from public.meter_replacements where id = $1`, [id]);
      if (!target) throw new AppException('RESOURCE_NOT_FOUND');
      // Cùng thứ tự khóa với MTR-03, BIL-05: phòng rồi phiếu
      await lockRow(manager, 'rooms', target.room_id);
      await lockRow(manager, 'meter_replacements', id);
      const replacement = await this.findOne(manager, id);
      if (replacement.status !== 'PENDING') throw new AppException('REQUEST_ALREADY_PROCESSED');
      // Phiếu phải do người khác người lập duyệt
      if (status === 'APPROVED' && replacement.requestedBy.id === ctx.user.id) {
        throw new AppException('SELF_APPROVAL_NOT_ALLOWED');
      }

      let readingCleared = false;
      if (status === 'APPROVED') {
        await this.assertNotBilled(manager, replacement.roomId, replacement.period, replacement.replacedOn);
        const deleted = await updateReturning(
          manager,
          `delete from public.meter_readings where room_id = $1 and meter_type = $2 and period = $3 returning id`,
          [replacement.roomId, replacement.meterType, replacement.period],
        );
        readingCleared = deleted.length > 0;
      }

      await manager.query(
        `update public.meter_replacements
            set status = $2, decided_by = $3, decided_at = now(), decision_note = $4
          where id = $1`,
        [id, status, ctx.user.id, note],
      );
      await this.auditLogsService.log(manager, ctx, {
        action: status === 'APPROVED' ? 'METER_REPLACEMENT_APPROVED' : 'METER_REPLACEMENT_REJECTED',
        entityType: 'METER_REPLACEMENT',
        entityId: id,
        summary: `${status === 'APPROVED' ? 'Duyệt' : 'Từ chối'} phiếu thay công tơ ${METER_LABELS[replacement.meterType]} phòng ${replacement.roomCode} ngày ${toVnDate(replacement.replacedOn)}`,
        before: { status: 'PENDING' },
        after: { status, note, ...(status === 'APPROVED' && { readingCleared }) },
      });
      if (replacement.requestedBy.id !== ctx.user.id) {
        await this.notificationsService.create(manager, {
          userId: replacement.requestedBy.id,
          ...decisionNotification(
            `Phiếu thay công tơ ${METER_LABELS[replacement.meterType].toLowerCase()} phòng ${replacement.roomCode}`,
            status === 'APPROVED',
            ctx.user.fullName,
            note,
          ),
          relatedType: 'METER_REPLACEMENT',
          relatedId: id,
        });
      }
      return { replacement: await this.findOne(manager, id), readingCleared };
    });
  }

  /**
   * Kỳ đã lập hóa đơn của phòng thì không thay đổi chỉ số được nữa (dùng phiếu điều chỉnh): hóa đơn tháng
   * của kỳ, hoặc hợp đồng đã thanh lý có thời gian chứa ngày thay.
   */
  private async assertNotBilled(manager: EntityManager, roomId: string, period: string, replacedOn: string) {
    const billed = await selectOne(
      manager,
      `select 1 from public.invoices i join public.billing_periods bp on bp.id = i.period_id
        where i.room_id = $1 and bp.period = $2 and i.invoice_type = 'MONTHLY'
       union all
       select 1 from public.contracts c
        where c.room_id = $1 and c.ended_on is not null and $3::date between c.start_date and c.ended_on
       limit 1`,
      [roomId, period, replacedOn],
    );
    if (billed) throw new AppException('METER_READING_LOCKED');
  }

  /** Chỉ số cũ của kỳ như MTR-01; `null` khi phòng không có hợp đồng hoặc kỳ trước chưa ghi. */
  private async previousReading(manager: EntityManager, roomId: string, type: MeterType, period: string) {
    const [contract] = await this.calculator.billableContracts(manager, period, roomId);
    if (!contract) return null;
    if (periodOf(contract.start_date) === period) return initialReading(contract, type);
    const row = await selectOne<{ current_reading: number }>(
      manager,
      `select current_reading from public.meter_readings where room_id = $1 and meter_type = $2 and period = $3`,
      [roomId, type, previousPeriod(period)],
    );
    return row?.current_reading ?? null;
  }

  private async findOne(manager: EntityManager, id: string) {
    const row = await selectOne<MeterReplacementRow>(manager, `${METER_REPLACEMENT_SELECT} where m.id = $1`, [id]);
    if (!row) throw new AppException('RESOURCE_NOT_FOUND');
    return toMeterReplacement(row);
  }
}
