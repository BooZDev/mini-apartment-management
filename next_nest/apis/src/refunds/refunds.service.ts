import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { DetailCode } from 'src/common/constants/error-codes';
import { RequestContext } from 'src/common/decorators/request-context.decorator';
import { lockRow, selectOne, selectRows, WhereBuilder } from 'src/common/database/query.util';
import { Paginated } from 'src/common/dto/paginated.dto';
import { AppException } from 'src/common/exceptions/app.exception';
import { vnToday } from 'src/common/utils/date.util';
import { buildOrderBy } from 'src/common/utils/sort.util';
import { formatMoney } from 'src/common/utils/text.util';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
import { INVOICE_SELECT, InvoiceRow } from 'src/invoices/invoice-view';
import { nextReceiptNumber } from 'src/payments/receipt-number';
import { CreateRefundDto, FindRefundsDto, RefundMethod } from './dto/refund.dto';
import { nextRefundNumber } from './refund-number';
import { REFUND_SELECT, RefundRow, toRefund } from './refund-view';

const SORT_FIELDS = { refundedOn: 'x.refunded_on', amount: 'x.amount', recordedAt: 'x.recorded_at' };

/** Số tiền của hóa đơn sau thao tác, trả kèm phản hồi REF-01. */
function amountsOf(r: InvoiceRow) {
  return {
    id: r.id,
    code: r.code,
    amountDue: r.amount_due,
    paidAmount: r.paid_amount,
    refundedAmount: r.refunded_amount,
    balance: r.balance,
    refundDue: r.refund_due,
    status: r.status,
  };
}

@Injectable()
export class RefundsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly auditLogsService: AuditLogsService,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  // REF-01 Lập phiếu hoàn tiền: khóa hóa đơn trả thừa (và hóa đơn được cấn trừ), số tiền tính lại ngay (trigger)
  create(invoiceId: string, dto: CreateRefundDto, ctx: RequestContext, idempotencyKey?: string) {
    const offset = dto.method === RefundMethod.OFFSET;
    if (offset && dto.targetInvoiceId === undefined) {
      throw AppException.field('targetInvoiceId', DetailCode.REQUIRED, 'Chọn hóa đơn được cấn trừ');
    }
    if (!offset && dto.targetInvoiceId !== undefined) {
      throw AppException.field('targetInvoiceId', DetailCode.INVALID_FORMAT, 'Chỉ chọn hóa đơn được cấn trừ khi cấn trừ');
    }
    if (offset && dto.recipientName !== undefined) {
      throw AppException.field('recipientName', DetailCode.INVALID_FORMAT, 'Cấn trừ không có người nhận tiền');
    }
    if (dto.targetInvoiceId === invoiceId) {
      throw AppException.field('targetInvoiceId', DetailCode.INVALID_FORMAT, 'Không cấn trừ vào chính hóa đơn trả thừa');
    }

    return this.idempotencyService.run(
      {
        key: idempotencyKey,
        required: true,
        userId: ctx.user.id,
        endpoint: `POST /invoices/${invoiceId}/refunds`,
        payload: dto,
        status: 201,
      },
      async (manager: EntityManager) => {
        // Khóa theo thứ tự id để hai phiếu cấn trừ chéo nhau không khóa chéo
        const ids = offset ? [invoiceId, dto.targetInvoiceId as string].sort() : [invoiceId];
        for (const id of ids) {
          if (!(await lockRow(manager, 'invoices', id))) {
            if (id === invoiceId) throw new AppException('RESOURCE_NOT_FOUND');
            throw AppException.field('targetInvoiceId', DetailCode.INVALID_FORMAT, 'Hóa đơn được cấn trừ không tồn tại');
          }
        }

        const invoice = await this.invoice(manager, invoiceId);
        if (invoice.refund_due === 0) throw new AppException('NO_REFUND_DUE');
        if (dto.amount > invoice.refund_due) {
          throw new AppException('AMOUNT_EXCEEDS_REFUND_DUE', [
            {
              field: 'amount',
              code: DetailCode.OUT_OF_RANGE,
              message: `Số trả thừa hiện tại là ${formatMoney(invoice.refund_due)}`,
              refundDue: invoice.refund_due,
            },
          ]);
        }

        let target: InvoiceRow | null = null;
        let creditPaymentId: string | null = null;
        if (offset) {
          target = await this.invoice(manager, dto.targetInvoiceId as string);
          if (target.contract_id !== invoice.contract_id) {
            throw AppException.field('targetInvoiceId', DetailCode.INVALID_FORMAT, 'Hóa đơn được cấn trừ phải cùng hợp đồng');
          }
          if (target.balance === 0) {
            throw AppException.field('targetInvoiceId', DetailCode.INVALID_FORMAT, 'Hóa đơn được cấn trừ không còn nợ');
          }
          if (dto.amount > target.balance) {
            throw new AppException('AMOUNT_EXCEEDS_BALANCE', [
              {
                field: 'amount',
                code: DetailCode.OUT_OF_RANGE,
                message: `Số còn nợ của ${target.code} là ${formatMoney(target.balance)}`,
                balance: target.balance,
              },
            ]);
          }
          // Thanh toán CREDIT ở hóa đơn được cấn trừ, người nộp là người đứng tên
          const receiptNumber = await nextReceiptNumber(manager);
          const payment = await selectOne<{ id: string }>(
            manager,
            `insert into public.payments (receipt_number, invoice_id, amount, method, payer_name, paid_on, note, recorded_by)
             values ($1, $2, $3, 'CREDIT', $4, $5, $6, $7) returning id`,
            [
              receiptNumber,
              target.id,
              dto.amount,
              invoice.primary_tenant_name,
              dto.refundedOn,
              `Cấn trừ tiền trả thừa của ${invoice.code}`,
              ctx.user.id,
            ],
          );
          creditPaymentId = payment!.id;
        }

        const refundNumber = await nextRefundNumber(manager);
        const row = await selectOne<{ id: string }>(
          manager,
          `insert into public.invoice_refunds
             (refund_number, invoice_id, amount, method, target_invoice_id, credit_payment_id,
              recipient_name, reference_code, refunded_on, note, recorded_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning id`,
          [
            refundNumber,
            invoiceId,
            dto.amount,
            dto.method,
            target?.id ?? null,
            creditPaymentId,
            offset ? null : (dto.recipientName ?? invoice.primary_tenant_name),
            dto.referenceCode ?? null,
            dto.refundedOn,
            dto.note ?? null,
            ctx.user.id,
          ],
        );

        await this.auditLogsService.log(manager, ctx, {
          action: 'REFUND_CREATED',
          entityType: 'INVOICE_REFUND',
          entityId: row!.id,
          summary: offset
            ? `Cấn trừ ${formatMoney(dto.amount)} trả thừa của ${invoice.code} sang ${target!.code}`
            : `Hoàn ${formatMoney(dto.amount)} trả thừa của ${invoice.code}`,
          after: {
            refundNumber,
            invoiceCode: invoice.code,
            amount: dto.amount,
            method: dto.method,
            targetInvoiceCode: target?.code ?? null,
            refundedOn: dto.refundedOn,
          },
        });

        return {
          refund: await this.findOne(row!.id, manager),
          invoice: amountsOf(await this.invoice(manager, invoiceId)),
          targetInvoice: target ? amountsOf(await this.invoice(manager, target.id)) : null,
        };
      },
    );
  }

  // REF-02 Danh sách phiếu hoàn tiền
  async findAll(query: FindRefundsDto) {
    const where = new WhereBuilder();
    if (query.invoiceId) where.add('f.invoice_id = ?', query.invoiceId);
    if (query.contractId) where.add('i.contract_id = ?', query.contractId);
    if (query.roomId) where.add('i.room_id = ?', query.roomId);
    if (query.method) where.add('f.method = ?', query.method);
    if (query.fromDate) where.add('f.refunded_on >= ?', query.fromDate);
    if (query.toDate) where.add('f.refunded_on <= ?', query.toDate);

    const orderBy = buildOrderBy(query.sort, SORT_FIELDS, '-refundedOn', 'x.recorded_at desc, x.id');
    const limit = where.param(query.pageSize);
    const offset = where.param((query.page - 1) * query.pageSize);
    const rows = await selectRows<RefundRow>(
      this.dataSource.manager,
      `select x.*, count(*) over () as total from (${REFUND_SELECT} ${where.sql}) x
        order by ${orderBy} limit ${limit} offset ${offset}`,
      where.params,
    );
    return new Paginated(rows.map((r) => toRefund(r)), query.page, query.pageSize, rows[0]?.total ?? 0);
  }

  // REF-03 Chi tiết phiếu hoàn tiền
  async findOne(id: string, manager: EntityManager = this.dataSource.manager) {
    const row = await selectOne<RefundRow>(manager, `${REFUND_SELECT} where f.id = $1`, [id]);
    if (!row) throw new AppException('RESOURCE_NOT_FOUND');
    return toRefund(row);
  }

  private async invoice(manager: EntityManager, id: string) {
    const row = await selectOne<InvoiceRow>(manager, `${INVOICE_SELECT} where i.id = $2`, [vnToday(), id]);
    if (!row) throw new AppException('RESOURCE_NOT_FOUND');
    return row;
  }
}
