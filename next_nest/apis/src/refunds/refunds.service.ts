import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { AuditLogsService } from 'src/audit-logs/audit-logs.service';
import { DetailCode } from 'src/common/constants/error-codes';
import { RequestContext } from 'src/common/decorators/request-context.decorator';
import { ApproveDto, ReasonDto, RejectDto } from 'src/common/dto/decision.dto';
import { lockRow, selectOne, selectRows, WhereBuilder } from 'src/common/database/query.util';
import { Paginated } from 'src/common/dto/paginated.dto';
import { AppException } from 'src/common/exceptions/app.exception';
import { vnToday } from 'src/common/utils/date.util';
import { buildOrderBy } from 'src/common/utils/sort.util';
import { formatMoney } from 'src/common/utils/text.util';
import { IdempotencyService } from 'src/idempotency/idempotency.service';
import { INVOICE_SELECT, InvoiceRow } from 'src/invoices/invoice-view';
import { APPROVER_ROLES, decisionNotification } from 'src/notifications/approval-notification';
import { NotificationType } from 'src/notifications/enums/notification-type.enum';
import { NotificationsService } from 'src/notifications/notifications.service';
import { FindCancellationRequestsDto } from 'src/payments/dto/payment.dto';
import { nextReceiptNumber } from 'src/payments/receipt-number';
import { CreateRefundDto, FindRefundsDto, RefundMethod } from './dto/refund.dto';
import { nextRefundNumber } from './refund-number';
import {
  REFUND_CANCELLATION_SELECT,
  REFUND_SELECT,
  RefundCancellationRow,
  RefundRow,
  toRefund,
  toRefundCancellation,
} from './refund-view';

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
    private readonly notificationsService: NotificationsService,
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
    if (query.status) where.add('f.status = ?', query.status);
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

  // REF-03 kèm yêu cầu hủy gần nhất, để hộp chi tiết hiện lý do, người gửi, người duyệt
  async findDetail(id: string) {
    const refund = await this.findOne(id);
    const latest = await selectOne<RefundCancellationRow>(
      this.dataSource.manager,
      `${REFUND_CANCELLATION_SELECT} where c.refund_id = $1 order by c.requested_at desc, c.id desc limit 1`,
      [id],
    );
    return { ...refund, cancellationRequest: latest ? toRefundCancellation(latest) : null };
  }

  // Kế toán gửi yêu cầu hủy phiếu hoàn: phiếu chờ hủy vẫn được tính vào số đã hoàn
  requestCancellation(refundId: string, dto: ReasonDto, ctx: RequestContext) {
    return this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'invoice_refunds', refundId))) throw new AppException('RESOURCE_NOT_FOUND');
      const refund = await this.findOne(refundId, manager);
      if (refund.status === 'CANCELLED') throw new AppException('REFUND_ALREADY_CANCELLED');
      if (refund.status === 'PENDING_CANCELLATION') throw new AppException('REFUND_CANCELLATION_ALREADY_PENDING');
      if (refund.targetInvoice) await this.assertTargetKeepsRefunds(manager, refund.targetInvoice.id, refund.amount);

      const row = await selectOne<{ id: string }>(
        manager,
        `insert into public.refund_cancellation_requests (refund_id, reason, requested_by)
         values ($1, $2, $3) returning id`,
        [refundId, dto.reason, ctx.user.id],
      );
      await manager.query(`update public.invoice_refunds set status = 'PENDING_CANCELLATION' where id = $1`, [refundId]);
      await this.auditLogsService.log(manager, ctx, {
        action: 'REFUND_CANCELLATION_REQUESTED',
        entityType: 'INVOICE_REFUND',
        entityId: refundId,
        summary: `Yêu cầu hủy phiếu hoàn ${refund.refundNumber} (${formatMoney(refund.amount)})`,
        after: { reason: dto.reason },
      });
      await this.notificationsService.createForRoles(manager, APPROVER_ROLES, ctx.user.id, {
        type: NotificationType.APPROVAL_REQUESTED,
        title: `Yêu cầu hủy phiếu hoàn ${refund.refundNumber} chờ duyệt`,
        message: `${ctx.user.fullName} xin hủy phiếu hoàn ${formatMoney(refund.amount)} của hóa đơn ${refund.invoiceCode}. Lý do: ${dto.reason}`,
        relatedType: 'REFUND_CANCELLATION',
        relatedId: row!.id,
      });
      return this.findCancellation(manager, row!.id);
    });
  }

  // Danh sách yêu cầu hủy phiếu hoàn
  async findCancellations(query: FindCancellationRequestsDto) {
    const where = new WhereBuilder();
    if (query.status) where.add('c.status = ?', query.status);
    const limit = where.param(query.pageSize);
    const offset = where.param((query.page - 1) * query.pageSize);
    const rows = await selectRows<RefundCancellationRow>(
      this.dataSource.manager,
      `select x.*, count(*) over () as total from (${REFUND_CANCELLATION_SELECT} ${where.sql}) x
        order by x.requested_at desc, x.id limit ${limit} offset ${offset}`,
      where.params,
    );
    return new Paginated(rows.map(toRefundCancellation), query.page, query.pageSize, rows[0]?.total ?? 0);
  }

  // Duyệt hủy: phiếu CANCELLED, số đã hoàn của hóa đơn tính lại; phiếu cấn trừ thì hủy luôn thanh toán CREDIT
  approveCancellation(id: string, dto: ApproveDto, ctx: RequestContext) {
    return this.decideCancellation(id, 'APPROVED', dto.note ?? null, ctx);
  }

  // Từ chối hủy: phiếu trở về VALID
  rejectCancellation(id: string, dto: RejectDto, ctx: RequestContext) {
    return this.decideCancellation(id, 'REJECTED', dto.note, ctx);
  }

  // Người gửi rút lại yêu cầu còn chờ duyệt: phiếu trở về VALID
  withdrawCancellation(id: string, ctx: RequestContext) {
    return this.decideCancellation(id, 'WITHDRAWN', null, ctx);
  }

  private decideCancellation(
    id: string,
    status: 'APPROVED' | 'REJECTED' | 'WITHDRAWN',
    note: string | null,
    ctx: RequestContext,
  ) {
    return this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'refund_cancellation_requests', id))) throw new AppException('RESOURCE_NOT_FOUND');
      const request = await this.findCancellation(manager, id);
      if (request.status !== 'PENDING') throw new AppException('REQUEST_ALREADY_PROCESSED');
      if (status === 'WITHDRAWN' && request.requestedBy.id !== ctx.user.id) throw new AppException('NOT_REQUESTER');
      if (status === 'APPROVED' && request.requestedBy.id === ctx.user.id) {
        throw new AppException('SELF_APPROVAL_NOT_ALLOWED');
      }

      // Cùng thứ tự khóa với REF-01: các hóa đơn theo id, rồi tới phiếu
      const refund = await this.findOne(request.refundId, manager);
      const invoiceIds = [refund.invoiceId, refund.targetInvoice?.id].filter((x): x is string => Boolean(x)).sort();
      for (const invoiceId of invoiceIds) await lockRow(manager, 'invoices', invoiceId);
      await lockRow(manager, 'invoice_refunds', refund.id);
      if (status === 'APPROVED' && refund.targetInvoice) {
        await this.assertTargetKeepsRefunds(manager, refund.targetInvoice.id, refund.amount);
      }

      if (status === 'WITHDRAWN') {
        await manager.query(
          `update public.refund_cancellation_requests set status = 'WITHDRAWN', decided_by = $2, decided_at = now() where id = $1`,
          [id, ctx.user.id],
        );
      } else {
        await manager.query(
          `update public.refund_cancellation_requests
              set status = $2, decided_by = $3, decided_at = now(), decision_note = $4
            where id = $1`,
          [id, status, ctx.user.id, note],
        );
      }
      if (status === 'APPROVED') {
        await manager.query(
          `update public.invoice_refunds set status = 'CANCELLED', cancelled_at = now(), cancel_reason = $2 where id = $1`,
          [refund.id, request.reason],
        );
        if (refund.creditPaymentId) {
          await manager.query(
            `update public.payments set status = 'CANCELLED', cancelled_at = now(), cancel_reason = $2 where id = $1`,
            [refund.creditPaymentId, `Hủy cùng phiếu hoàn ${refund.refundNumber}`],
          );
        }
      } else {
        await manager.query(`update public.invoice_refunds set status = 'VALID' where id = $1`, [refund.id]);
      }

      const action = {
        APPROVED: 'REFUND_CANCELLED',
        REJECTED: 'REFUND_CANCELLATION_REJECTED',
        WITHDRAWN: 'REFUND_CANCELLATION_WITHDRAWN',
      }[status];
      const verb = { APPROVED: 'Hủy', REJECTED: 'Từ chối hủy', WITHDRAWN: 'Rút lại yêu cầu hủy' }[status];
      await this.auditLogsService.log(manager, ctx, {
        action,
        entityType: 'INVOICE_REFUND',
        entityId: refund.id,
        summary: `${verb} phiếu hoàn ${refund.refundNumber} (${formatMoney(refund.amount)})`,
        before: { status: 'PENDING_CANCELLATION' },
        after: { status: status === 'APPROVED' ? 'CANCELLED' : 'VALID', ...(note && { note }) },
      });
      if (status !== 'WITHDRAWN' && request.requestedBy.id !== ctx.user.id) {
        await this.notificationsService.create(manager, {
          userId: request.requestedBy.id,
          ...decisionNotification(`Yêu cầu hủy phiếu hoàn ${refund.refundNumber}`, status === 'APPROVED', ctx.user.fullName, note),
          relatedType: 'REFUND_CANCELLATION',
          relatedId: id,
        });
      }
      return this.findCancellation(manager, id);
    });
  }

  /** Bỏ khoản CREDIT ở hóa đơn được cấn trừ mà số đã trả còn lại nhỏ hơn số hóa đơn đó đã hoàn thì không cho hủy. */
  private async assertTargetKeepsRefunds(manager: EntityManager, targetInvoiceId: string, creditAmount: number) {
    const target = await this.invoice(manager, targetInvoiceId);
    if (target.paid_amount - creditAmount < target.refunded_amount) throw new AppException('REFUND_TARGET_HAS_REFUND');
  }

  private async findCancellation(manager: EntityManager, id: string) {
    const row = await selectOne<RefundCancellationRow>(manager, `${REFUND_CANCELLATION_SELECT} where c.id = $1`, [id]);
    if (!row) throw new AppException('RESOURCE_NOT_FOUND');
    return toRefundCancellation(row);
  }

  private async invoice(manager: EntityManager, id: string) {
    const row = await selectOne<InvoiceRow>(manager, `${INVOICE_SELECT} where i.id = $2`, [vnToday(), id]);
    if (!row) throw new AppException('RESOURCE_NOT_FOUND');
    return row;
  }
}
