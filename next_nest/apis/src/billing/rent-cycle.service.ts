import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { CalculationMethod } from 'src/charge-types/enums/calculation-method.enum';
import { RequestContext } from 'src/common/decorators/request-context.decorator';
import { lockRow, selectOne, selectRows } from 'src/common/database/query.util';
import { addDays, compactDate, toVnDate, vnToday } from 'src/common/utils/date.util';
import { formatMoney } from 'src/common/utils/text.util';
import { NotificationType } from 'src/notifications/enums/notification-type.enum';
import { NotificationsService } from 'src/notifications/notifications.service';
import { InvoiceLineDraft } from './billing.types';
import { insertInvoice } from './invoice-writer';
import { cyclesDue, monthsOf, RentCycle, RentSegment, rentSegments } from './rent-cycle';

/** Thông tin hợp đồng cần để lập hóa đơn chu kỳ. */
export type CycleContract = {
  id: string;
  room_id: string;
  room_code: string;
  primary_name: string;
  tenant_user_id: string;
};

type SegmentSource = {
  start_date: string;
  end_date: string;
  monthly_rent: number;
  rent_cycle_months: number;
};

/** Hóa đơn tiền phòng thu trước theo chu kỳ (BR-26, đặc tả mục 5.8). */
@Injectable()
export class RentCycleService {
  private readonly logger = new Logger(RentCycleService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /** Các đoạn của hợp đồng: đoạn gốc và mỗi lần gia hạn. */
  async segments(manager: EntityManager, contractId: string, contract?: SegmentSource): Promise<RentSegment[]> {
    const source =
      contract ??
      (await selectOne<SegmentSource>(
        manager,
        `select start_date, end_date, monthly_rent, rent_cycle_months from public.contracts where id = $1`,
        [contractId],
      ));
    if (!source) return [];
    const renewals = await selectRows<{
      effective_from: string;
      previous_end_date: string;
      new_end_date: string;
      monthly_rent: number | null;
      rent_cycle_months: number | null;
    }>(
      manager,
      `select effective_from, previous_end_date, new_end_date, monthly_rent, rent_cycle_months
         from public.contract_renewals where contract_id = $1 order by effective_from`,
      [contractId],
    );
    return rentSegments(
      {
        startDate: source.start_date,
        endDate: source.end_date,
        monthlyRent: source.monthly_rent,
        rentCycleMonths: source.rent_cycle_months,
      },
      renewals.map((r) => ({
        effectiveFrom: r.effective_from,
        previousEndDate: r.previous_end_date,
        newEndDate: r.new_end_date,
        monthlyRent: r.monthly_rent,
        rentCycleMonths: r.rent_cycle_months,
      })),
    );
  }

  /**
   * Lập hóa đơn cho một chu kỳ trong giao dịch của người gọi. `actor = null`: tác vụ định kỳ.
   * Không lập khi chu kỳ đã có hóa đơn, hoặc mọi tháng của chu kỳ đã có tiền phòng trên hóa đơn tháng.
   */
  async issueCycle(manager: EntityManager, contract: CycleContract, cycle: RentCycle, actor: RequestContext | null) {
    const existing = await selectOne(
      manager,
      `select 1 from public.invoices where contract_id = $1 and invoice_type = 'RENT_CYCLE' and coverage_from = $2`,
      [contract.id, cycle.from],
    );
    if (existing) return null;

    // Mỗi ngày ở chỉ tính tiền phòng một lần: bỏ tháng đã có tiền phòng trên hóa đơn tháng
    const billed = new Set(await this.monthsWithMonthlyRent(manager, contract.id, cycle.months.map((m) => m.period)));
    const months = cycle.months.filter((m) => !billed.has(m.period));
    if (months.length === 0) return null;

    const rent = await selectOne<{ id: string; name: string; unit: string }>(
      manager,
      `select id, name, unit from public.charge_types where calculation_method = 'CONTRACT_RENT'`,
    );
    if (!rent) throw new Error('Thiếu khoản thu Tiền phòng của hệ thống');
    const lines: InvoiceLineDraft[] = months.map((m) => ({
      chargeTypeId: rent.id,
      description: `${rent.name} tháng ${m.period.slice(5)}/${m.period.slice(0, 4)}`,
      calculationMethod: CalculationMethod.CONTRACT_RENT,
      quantity: 1,
      unit: rent.unit,
      unitPrice: cycle.rent,
      amount: m.amount,
      previousReading: null,
      currentReading: null,
      daysCharged: m.days?.charged ?? null,
      daysInPeriod: m.days?.inPeriod ?? null,
      priceId: null,
    }));

    // Hạn như hóa đơn tháng: ngày lập (ngày bắt đầu chu kỳ) cộng số ngày đến hạn mặc định của tòa (SET-01) lúc lập
    const settings = await selectOne<{ default_payment_term_days: number }>(
      manager,
      `select default_payment_term_days from public.building_settings where id = 1`,
    );
    const dueDate = addDays(cycle.from, settings?.default_payment_term_days ?? 10);

    const code = await this.code(manager, cycle.from, contract.room_code);
    const { id, totalAmount } = await insertInvoice(manager, {
      code,
      invoiceType: 'RENT_CYCLE',
      periodId: null,
      roomId: contract.room_id,
      contractId: contract.id,
      primaryTenantName: contract.primary_name,
      billingDate: cycle.from,
      dueDate,
      coverageFrom: cycle.from,
      coverageTo: cycle.to,
      lines,
      issuedBy: actor?.user.id ?? null,
    });

    await this.notificationsService.create(manager, {
      userId: contract.tenant_user_id,
      type: NotificationType.INVOICE_ISSUED,
      title: `Hóa đơn tiền phòng ${code}`,
      message: `Tiền phòng phòng ${contract.room_code} từ ${toVnDate(cycle.from)} đến ${toVnDate(cycle.to)}: ${formatMoney(totalAmount)}, hạn thanh toán ${toVnDate(dueDate)}`,
      relatedType: 'INVOICE',
      relatedId: id,
    });
    const entry = {
      action: 'RENT_CYCLE_INVOICE_ISSUED',
      entityType: 'INVOICE',
      entityId: id,
      summary: `Lập ${code}: tiền phòng ${toVnDate(cycle.from)} đến ${toVnDate(cycle.to)}, ${formatMoney(totalAmount)}`,
      after: { code, coverageFrom: cycle.from, coverageTo: cycle.to, totalAmount, lineCount: lines.length },
    };
    if (actor) await this.auditLogsService.log(manager, actor, entry);
    else await this.auditLogsService.logSystem(manager, entry);
    return { id, code, totalAmount };
  }

  /**
   * Tác vụ định kỳ: lập hóa đơn cho các chu kỳ đến hạn (trước 5 ngày) của hợp đồng chưa kết thúc,
   * mỗi hợp đồng một giao dịch; hợp đồng lỗi không làm hỏng hợp đồng khác.
   */
  async issueDue(today: string = vnToday()) {
    const contracts = await selectRows<CycleContract & SegmentSource & { imported_on: string }>(
      this.dataSource.manager,
      `select c.id, c.room_id, r.code as room_code, o.full_name as primary_name, c.tenant_user_id,
              c.start_date, c.end_date, c.monthly_rent, c.rent_cycle_months,
              (c.created_at at time zone 'Asia/Ho_Chi_Minh')::date::text as imported_on
         from public.contracts c
         join public.rooms r on r.id = c.room_id
         join public.occupants o on o.id = c.primary_occupant_id
        where c.ended_on is null
          and (c.rent_cycle_months >= 2
               or exists (select 1 from public.contract_renewals cr where cr.contract_id = c.id and cr.rent_cycle_months >= 2))
        order by r.code`,
    );

    let issued = 0;
    for (const contract of contracts) {
      try {
        issued += await this.dataSource.transaction(async (manager) => {
          // Khóa hợp đồng: không lập song song với kết thúc, gia hạn
          await lockRow(manager, 'contracts', contract.id);
          const ended = await selectOne(manager, `select 1 from public.contracts where id = $1 and ended_on is not null`, [contract.id]);
          if (ended) return 0;
          const segments = await this.segments(manager, contract.id);
          let count = 0;
          for (const cycle of cyclesDue(segments, today, contract.imported_on)) {
            if (await this.issueCycle(manager, contract, cycle, null)) count++;
          }
          return count;
        });
      } catch (error) {
        this.logger.error(`Lập hóa đơn chu kỳ lỗi, phòng ${contract.room_code}`, (error as Error).stack);
      }
    }
    return issued;
  }

  /**
   * Tiền phòng đã lập trên hóa đơn chu kỳ cho những ngày sau `endedOn` (CTR-08 `unusedPrepaidRent`),
   * chỉ để đối chiếu với điều khoản hoàn tiền của hợp đồng.
   */
  async unusedPrepaidRent(manager: EntityManager, contractId: string, endedOn: string) {
    const invoices = await selectRows<{ coverage_from: string; coverage_to: string }>(
      manager,
      `select coverage_from, coverage_to from public.invoices
        where contract_id = $1 and invoice_type = 'RENT_CYCLE' and coverage_to > $2::date
        order by coverage_from`,
      [contractId, endedOn],
    );
    if (invoices.length === 0) return null;

    const segments = await this.segments(manager, contractId);
    const firstUnused = addDays(endedOn, 1);
    let amount = 0;
    let from: string | null = null;
    for (const invoice of invoices) {
      const start = invoice.coverage_from > firstUnused ? invoice.coverage_from : firstUnused;
      const rent = segments.find((s) => s.from <= invoice.coverage_from && invoice.coverage_from <= s.to)?.rent;
      if (rent === undefined) continue;
      const months = monthsOf(start, invoice.coverage_to, rent);
      const billed = new Set(await this.monthsWithMonthlyRent(manager, contractId, months.map((m) => m.period)));
      amount += months.filter((m) => !billed.has(m.period)).reduce((sum, m) => sum + m.amount, 0);
      from ??= start;
    }
    return { from: from ?? firstUnused, to: invoices[invoices.length - 1].coverage_to, amount };
  }

  /** Các kỳ trong danh sách đã có tiền phòng trên hóa đơn tháng của hợp đồng. */
  private async monthsWithMonthlyRent(manager: EntityManager, contractId: string, periods: string[]) {
    const rows = await selectRows<{ period: string }>(
      manager,
      `select distinct bp.period from public.invoices i
         join public.billing_periods bp on bp.id = i.period_id
         join public.invoice_lines l on l.invoice_id = i.id and l.calculation_method = 'CONTRACT_RENT'
        where i.contract_id = $1 and i.invoice_type = 'MONTHLY' and bp.period = any($2::text[])`,
      [contractId, periods],
    );
    return rows.map((r) => r.period);
  }

  /** TP-YYYYMMDD-<mã phòng>; trùng mã (hợp đồng khác của phòng cùng ngày bắt đầu chu kỳ) thì thêm hậu tố. */
  private async code(manager: EntityManager, from: string, roomCode: string) {
    const base = `TP-${compactDate(from)}-${roomCode}`;
    const existing = await selectRows<{ code: string }>(manager, `select code from public.invoices where code like $1`, [`${base}%`]);
    return existing.length === 0 ? base : `${base}-${existing.length + 1}`;
  }
}
