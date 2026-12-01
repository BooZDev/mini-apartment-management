import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import { ReqCtx, type RequestContext } from 'src/common/decorators/request-context.decorator';
import { ParseIdPipe } from 'src/common/pipes/parse-id.pipe';
import { CreateRefundDto, FindRefundsDto } from './dto/refund.dto';
import { RefundsService } from './refunds.service';

@ApiTags('refunds')
@ApiCookieAuth()
@Controller()
export class RefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  // REF-01 Lập phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT)
  @Post('invoices/:invoiceId/refunds')
  @ApiOperation({
    summary: 'Lập phiếu hoàn tiền trả thừa',
    description:
      'REF-01. Cần quyền ACCOUNTANT. Bắt buộc header Idempotency-Key. Trả lại người thuê (CASH, BANK_TRANSFER) hoặc cấn trừ vào hóa đơn còn nợ khác của cùng hợp đồng (OFFSET); không vượt số trả thừa',
  })
  @ApiParam({ name: 'invoiceId', description: 'ID hóa đơn trả thừa (OVERPAID)' })
  @ApiHeader({ name: 'Idempotency-Key', required: true, description: 'UUID sinh mỗi lần mở form' })
  @ApiBody({ type: CreateRefundDto })
  create(
    @Param('invoiceId', ParseIdPipe) invoiceId: string,
    @Body() dto: CreateRefundDto,
    @ReqCtx() ctx: RequestContext,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.refundsService.create(invoiceId, dto, ctx, idempotencyKey);
  }

  // REF-02 Danh sách phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT, Role.MANAGER, Role.OWNER)
  @Get('refunds')
  @ApiOperation({ summary: 'Danh sách phiếu hoàn tiền', description: 'REF-02. Cần quyền ACCOUNTANT, MANAGER hoặc OWNER' })
  findAll(@Query() query: FindRefundsDto) {
    return this.refundsService.findAll(query);
  }

  // REF-03 Chi tiết phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT, Role.MANAGER, Role.OWNER)
  @Get('refunds/:refundId')
  @ApiOperation({ summary: 'Chi tiết phiếu hoàn tiền', description: 'REF-03. Cần quyền ACCOUNTANT, MANAGER hoặc OWNER' })
  @ApiParam({ name: 'refundId', description: 'ID phiếu hoàn tiền' })
  findOne(@Param('refundId', ParseIdPipe) refundId: string) {
    return this.refundsService.findOne(refundId);
  }
}
