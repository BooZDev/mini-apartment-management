import { Injectable, StreamableFile } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Role } from 'src/auth/enums/role.enum';
import { CurrentUser } from 'src/auth/types/current-user';
import { AppException } from 'src/common/exceptions/app.exception';
import { validationDetails } from 'src/common/pipes/validation.pipe';
import { compactDate, vnToday } from 'src/common/utils/date.util';
import { buildWorkbook, ExcelColumn } from 'src/common/utils/excel.util';
import { DebtsQueryDto, MonthRangeDto, OccupancyQueryDto, ReportType } from './dto/report.dto';
import { ReportsService } from './reports.service';

type DebtItem = Awaited<ReturnType<ReportsService['debts']>>['data'][number];
type RevenueItem = Awaited<ReturnType<ReportsService['revenue']>>[number];
type ProfitItem = Awaited<ReturnType<ReportsService['profit']>>[number];
type ExpiringContract = Awaited<ReturnType<ReportsService['occupancy']>>['expiringContracts'][number];

const REPORT_ROLES: Record<ReportType, Role[]> = {
  [ReportType.DEBTS]: [Role.ACCOUNTANT, Role.OWNER],
  [ReportType.REVENUE]: [Role.OWNER],
  [ReportType.PROFIT]: [Role.OWNER],
  [ReportType.OCCUPANCY]: [Role.OWNER, Role.MANAGER],
};

const DEBT_COLUMNS: ExcelColumn<DebtItem>[] = [
  { header: 'Phòng', value: (r) => r.roomCode, width: 10 },
  { header: 'Người đứng tên', value: (r) => r.primaryTenantName, width: 26 },
  { header: 'Trạng thái hợp đồng', value: (r) => r.contractStatus, width: 18 },
  { header: 'Số hóa đơn còn nợ', value: (r) => r.unpaidInvoiceCount, width: 16 },
  { header: 'Tổng còn nợ', value: (r) => r.totalBalance, width: 16 },
  { header: 'Nợ quá hạn', value: (r) => r.overdueBalance, width: 16 },
  { header: 'Hạn sớm nhất', value: (r) => r.oldestDueDate, width: 14 },
];

const REVENUE_COLUMNS: ExcelColumn<RevenueItem>[] = [
  { header: 'Tháng', value: (r) => r.month, width: 10 },
  { header: 'Tổng thực thu', value: (r) => r.totalCollected, width: 16 },
  { header: 'Số lần nộp', value: (r) => r.paymentCount, width: 12 },
  { header: 'Tiền mặt', value: (r) => r.cashAmount, width: 16 },
  { header: 'Chuyển khoản', value: (r) => r.bankTransferAmount, width: 16 },
  { header: 'Cấn trừ cọc', value: (r) => r.depositAmount, width: 16 },
  { header: 'Đã hủy (đối chiếu)', value: (r) => r.cancelledAmount, width: 18 },
  { header: 'Trả lại người thuê', value: (r) => r.refundedAmount, width: 18 },
  { header: 'Doanh thu', value: (r) => r.netCollected, width: 16 },
];

const PROFIT_COLUMNS: ExcelColumn<ProfitItem>[] = [
  { header: 'Tháng', value: (r) => r.month, width: 10 },
  { header: 'Doanh thu', value: (r) => r.revenue, width: 16 },
  { header: 'Chi phí', value: (r) => r.expenses, width: 16 },
  { header: 'Lợi nhuận', value: (r) => r.profit, width: 16 },
];

const EXPIRING_COLUMNS: ExcelColumn<ExpiringContract>[] = [
  { header: 'Phòng', value: (r) => r.roomCode, width: 10 },
  { header: 'Người đứng tên', value: (r) => r.primaryTenantName, width: 26 },
  { header: 'Ngày hết hạn', value: (r) => r.endDate, width: 14 },
];

/** Xuất báo cáo ra Excel; số liệu lấy từ ReportsService. */
@Injectable()
export class ReportExportService {
  constructor(private readonly reportsService: ReportsService) {}

  async export(type: string, rawQuery: Record<string, unknown>, user: CurrentUser) {
    if (!Object.values(ReportType).includes(type as ReportType)) throw new AppException('RESOURCE_NOT_FOUND');
    const reportType = type as ReportType;
    if (!REPORT_ROLES[reportType].some((role) => user.roles.includes(role))) throw new AppException('FORBIDDEN');

    const name = `bao-cao-${reportType}-${compactDate(vnToday())}.xlsx`;
    return new StreamableFile(await this.workbook(reportType, rawQuery), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${name}"`,
    });
  }

  private async workbook(type: ReportType, rawQuery: Record<string, unknown>): Promise<Buffer> {
    switch (type) {
      case ReportType.DEBTS: {
        const { data } = await this.reportsService.debts(await parseQuery(DebtsQueryDto, rawQuery), false);
        return buildWorkbook('Công nợ', DEBT_COLUMNS, data);
      }
      case ReportType.REVENUE:
        return buildWorkbook('Doanh thu', REVENUE_COLUMNS, await this.reportsService.revenue(await parseQuery(MonthRangeDto, rawQuery)));
      case ReportType.PROFIT:
        return buildWorkbook('Thu chi', PROFIT_COLUMNS, await this.reportsService.profit(await parseQuery(MonthRangeDto, rawQuery)));
      case ReportType.OCCUPANCY: {
        const report = await this.reportsService.occupancy(await parseQuery(OccupancyQueryDto, rawQuery));
        return buildWorkbook('Hợp đồng sắp hết hạn', EXPIRING_COLUMNS, report.expiringContracts);
      }
    }
  }
}

async function parseQuery<T extends object>(cls: new () => T, raw: Record<string, unknown>): Promise<T> {
  const dto = plainToInstance(cls, raw);
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  if (errors.length > 0) throw new AppException('VALIDATION_ERROR', validationDetails(errors));
  return dto;
}
