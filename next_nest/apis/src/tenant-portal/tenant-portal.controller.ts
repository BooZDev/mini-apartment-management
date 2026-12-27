import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { AuthUser } from 'src/auth/decorators/auth-user.decorator';
import { Roles } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import type { CurrentUser } from 'src/auth/types/current-user';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';
import { ParseIdPipe } from 'src/common/pipes/parse-id.pipe';
import { CreateTenantRequestDto } from 'src/tenant-requests/dto/tenant-request.dto';
import { MyInvoicesQueryDto } from './tenant-portal.dto';
import { TenantPortalService } from './tenant-portal.service';

@ApiTags('me')
@ApiCookieAuth()
@Roles(Role.TENANT)
@Controller('me')
export class TenantPortalController {
  constructor(private readonly tenantPortalService: TenantPortalService) {}

  @Get('room')
  @ApiOperation({ summary: 'Phòng của tôi', description: 'TEN-01. Người thuê. Không có CCCD hay thông tin cá nhân của người khác' })
  room(@AuthUser() user: CurrentUser) {
    return this.tenantPortalService.room(user);
  }

  @Get('invoices')
  @ApiOperation({ summary: 'Hóa đơn của tôi', description: 'TEN-02. Người thuê. Gồm cả hóa đơn thanh lý' })
  invoices(@AuthUser() user: CurrentUser, @Query() query: MyInvoicesQueryDto) {
    return this.tenantPortalService.invoices(user, query);
  }

  @Get('invoices/:invoiceId')
  @ApiOperation({
    summary: 'Chi tiết một hóa đơn của tôi',
    description: 'TEN-03. Người thuê. Chỉ phiếu điều chỉnh đã duyệt; hóa đơn phòng khác trả 404',
  })
  @ApiParam({ name: 'invoiceId', description: 'ID hóa đơn' })
  invoice(@AuthUser() user: CurrentUser, @Param('invoiceId', ParseIdPipe) invoiceId: string) {
    return this.tenantPortalService.invoice(user, invoiceId);
  }

  @Get('payments')
  @ApiOperation({ summary: 'Lịch sử thanh toán của tôi', description: 'TEN-04. Người thuê' })
  payments(@AuthUser() user: CurrentUser, @Query() query: PaginationQueryDto) {
    return this.tenantPortalService.payments(user, query);
  }

  @Get('payments/:paymentId/receipt')
  @ApiOperation({ summary: 'Biên lai', description: 'TEN-05. Người thuê' })
  @ApiParam({ name: 'paymentId', description: 'ID thanh toán' })
  receipt(@AuthUser() user: CurrentUser, @Param('paymentId', ParseIdPipe) paymentId: string) {
    return this.tenantPortalService.receipt(user, paymentId);
  }

  @Get('contract')
  @ApiOperation({ summary: 'Hợp đồng của tôi', description: 'TEN-06. Người thuê. Người ở chỉ có họ tên' })
  contract(@AuthUser() user: CurrentUser) {
    return this.tenantPortalService.contract(user);
  }

  @Get('occupants')
  @ApiOperation({
    summary: 'Người đang ở trong hợp đồng của tôi',
    description: 'Chỉ trả id, họ tên và cờ đứng tên của người đang ở (không lộ PII) để chọn khi gửi yêu cầu MOVE_OUT / UPDATE (US-10)',
  })
  occupants(@AuthUser() user: CurrentUser) {
    return this.tenantPortalService.occupants(user);
  }

  @Post('requests')
  @ApiOperation({
    summary: 'Gửi yêu cầu',
    description: 'TEN-07. Người thuê. Thay đổi người ở (chờ duyệt) hoặc sửa chữa; hợp đồng đã kết thúc chỉ còn quyền xem',
  })
  @ApiBody({ type: CreateTenantRequestDto })
  createRequest(@AuthUser() user: CurrentUser, @Body() dto: CreateTenantRequestDto) {
    return this.tenantPortalService.createRequest(user, dto);
  }

  @Get('requests')
  @ApiOperation({ summary: 'Yêu cầu đã gửi', description: 'TEN-08. Người thuê' })
  requests(@AuthUser() user: CurrentUser, @Query() query: PaginationQueryDto) {
    return this.tenantPortalService.requests(user, query);
  }
}
