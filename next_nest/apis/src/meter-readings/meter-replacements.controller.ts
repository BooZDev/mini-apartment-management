import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBody, ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decorators/role.decorator';
import { Role } from 'src/auth/enums/role.enum';
import { ReqCtx, type RequestContext } from 'src/common/decorators/request-context.decorator';
import { ApproveDto, RejectDto } from 'src/common/dto/decision.dto';
import { ParseIdPipe } from 'src/common/pipes/parse-id.pipe';
import { CreateMeterReplacementDto, FindMeterReplacementsDto } from './dto/meter-replacement.dto';
import { MeterReplacementsService } from './meter-replacements.service';

@ApiTags('meter-replacements')
@ApiCookieAuth()
@Controller('meter-replacements')
export class MeterReplacementsController {
  constructor(private readonly meterReplacementsService: MeterReplacementsService) {}

  // MTR-03 Lập phiếu thay công tơ
  @Roles(Role.MANAGER)
  @Post()
  @ApiOperation({
    summary: 'Lập phiếu thay công tơ',
    description:
      'MTR-03. Cần quyền MANAGER. Thay công tơ hoặc công tơ quay vòng về 0; chờ Chủ nhà duyệt. Kỳ đã phát hành hóa đơn của phòng thì không lập được',
  })
  @ApiBody({ type: CreateMeterReplacementDto })
  create(@Body() dto: CreateMeterReplacementDto, @ReqCtx() ctx: RequestContext) {
    return this.meterReplacementsService.create(dto, ctx);
  }

  // MTR-04 Danh sách phiếu thay công tơ
  @Roles(Role.MANAGER, Role.OWNER, Role.ACCOUNTANT)
  @Get()
  @ApiOperation({
    summary: 'Danh sách phiếu thay công tơ',
    description: 'MTR-04. Cần quyền MANAGER, OWNER hoặc ACCOUNTANT',
  })
  findAll(@Query() query: FindMeterReplacementsDto) {
    return this.meterReplacementsService.findAll(query);
  }

  // MTR-05 Duyệt phiếu thay công tơ
  @Roles(Role.OWNER)
  @Post(':replacementId/approve')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Duyệt phiếu thay công tơ',
    description:
      'MTR-05. Cần quyền OWNER; không tự duyệt phiếu mình lập. Chỉ số của kỳ đã ghi trước khi có phiếu bị xóa để ghi lại theo công tơ mới',
  })
  @ApiParam({ name: 'replacementId', description: 'ID phiếu thay công tơ' })
  @ApiBody({ type: ApproveDto, required: false })
  approve(
    @Param('replacementId', ParseIdPipe) replacementId: string,
    @Body() dto: ApproveDto,
    @ReqCtx() ctx: RequestContext,
  ) {
    return this.meterReplacementsService.approve(replacementId, dto, ctx);
  }

  // MTR-06 Từ chối phiếu thay công tơ
  @Roles(Role.OWNER)
  @Post(':replacementId/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Từ chối phiếu thay công tơ', description: 'MTR-06. Cần quyền OWNER; bắt buộc ghi lý do' })
  @ApiParam({ name: 'replacementId', description: 'ID phiếu thay công tơ' })
  @ApiBody({ type: RejectDto })
  reject(
    @Param('replacementId', ParseIdPipe) replacementId: string,
    @Body() dto: RejectDto,
    @ReqCtx() ctx: RequestContext,
  ) {
    return this.meterReplacementsService.reject(replacementId, dto, ctx);
  }

  // Rút lại phiếu thay công tơ còn chờ duyệt
  @Roles(Role.MANAGER)
  @Post(':replacementId/withdraw')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rút lại phiếu thay công tơ',
    description: 'Cần quyền MANAGER; chỉ người lập rút được phiếu còn chờ duyệt',
  })
  @ApiParam({ name: 'replacementId', description: 'ID phiếu thay công tơ' })
  withdraw(@Param('replacementId', ParseIdPipe) replacementId: string, @ReqCtx() ctx: RequestContext) {
    return this.meterReplacementsService.withdraw(replacementId, ctx);
  }
}
