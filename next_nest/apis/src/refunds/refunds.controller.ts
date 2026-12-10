import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiHeader, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import { ReqCtx, type RequestContext } from 'src/common/decorators/request-context.decorator';
import { ApproveDto, ReasonDto, RejectDto } from 'src/common/dto/decision.dto';
import { ParseIdPipe } from 'src/common/pipes/parse-id.pipe';
import { FindCancellationRequestsDto } from 'src/payments/dto/payment.dto';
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
  @ApiOperation({
    summary: 'Chi tiết phiếu hoàn tiền',
    description: 'REF-03. Cần quyền ACCOUNTANT, MANAGER hoặc OWNER; kèm yêu cầu hủy gần nhất',
  })
  @ApiParam({ name: 'refundId', description: 'ID phiếu hoàn tiền' })
  findOne(@Param('refundId', ParseIdPipe) refundId: string) {
    return this.refundsService.findDetail(refundId);
  }

  // Gửi yêu cầu hủy phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT)
  @Post('refunds/:refundId/cancellation-requests')
  @ApiOperation({
    summary: 'Gửi yêu cầu hủy phiếu hoàn tiền',
    description: 'Cần quyền ACCOUNTANT. Phiếu vẫn được tính vào số đã hoàn cho đến khi duyệt hủy',
  })
  @ApiParam({ name: 'refundId', description: 'ID phiếu hoàn tiền' })
  @ApiBody({ type: ReasonDto })
  requestCancellation(
    @Param('refundId', ParseIdPipe) refundId: string,
    @Body() dto: ReasonDto,
    @ReqCtx() ctx: RequestContext,
  ) {
    return this.refundsService.requestCancellation(refundId, dto, ctx);
  }

  // Danh sách yêu cầu hủy phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT, Role.MANAGER, Role.OWNER)
  @Get('refund-cancellation-requests')
  @ApiOperation({
    summary: 'Danh sách yêu cầu hủy phiếu hoàn tiền',
    description: 'Cần quyền ACCOUNTANT, MANAGER hoặc OWNER',
  })
  findCancellations(@Query() query: FindCancellationRequestsDto) {
    return this.refundsService.findCancellations(query);
  }

  // Duyệt hủy phiếu hoàn tiền
  @Roles(Role.MANAGER, Role.OWNER)
  @Post('refund-cancellation-requests/:requestId/approve')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Duyệt hủy phiếu hoàn tiền',
    description:
      'Cần quyền MANAGER hoặc OWNER; không tự duyệt yêu cầu mình gửi. Phiếu cấn trừ thì thanh toán CREDIT đi kèm cũng bị hủy',
  })
  @ApiParam({ name: 'requestId', description: 'ID yêu cầu hủy phiếu hoàn' })
  @ApiBody({ type: ApproveDto, required: false })
  approve(@Param('requestId', ParseIdPipe) requestId: string, @Body() dto: ApproveDto, @ReqCtx() ctx: RequestContext) {
    return this.refundsService.approveCancellation(requestId, dto, ctx);
  }

  // Từ chối hủy phiếu hoàn tiền
  @Roles(Role.MANAGER, Role.OWNER)
  @Post('refund-cancellation-requests/:requestId/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Từ chối hủy phiếu hoàn tiền', description: 'Cần quyền MANAGER hoặc OWNER; bắt buộc ghi lý do' })
  @ApiParam({ name: 'requestId', description: 'ID yêu cầu hủy phiếu hoàn' })
  @ApiBody({ type: RejectDto })
  reject(@Param('requestId', ParseIdPipe) requestId: string, @Body() dto: RejectDto, @ReqCtx() ctx: RequestContext) {
    return this.refundsService.rejectCancellation(requestId, dto, ctx);
  }

  // Rút lại yêu cầu hủy phiếu hoàn tiền
  @Roles(Role.ACCOUNTANT)
  @Post('refund-cancellation-requests/:requestId/withdraw')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rút lại yêu cầu hủy phiếu hoàn tiền',
    description: 'Cần quyền ACCOUNTANT; chỉ người gửi rút được yêu cầu còn chờ duyệt, phiếu trở về VALID',
  })
  @ApiParam({ name: 'requestId', description: 'ID yêu cầu hủy phiếu hoàn' })
  withdraw(@Param('requestId', ParseIdPipe) requestId: string, @ReqCtx() ctx: RequestContext) {
    return this.refundsService.withdrawCancellation(requestId, ctx);
  }
}
