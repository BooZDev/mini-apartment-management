import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { ApprovalStatus } from 'src/adjustments/dto/adjustment.dto';
import { IsDateOnly, IsNotFutureDate, IsPeriod } from 'src/common/decorators/validators.decorator';
import { ReasonDto } from 'src/common/dto/decision.dto';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';
import { MeterType } from 'src/contracts/enums/contract.enum';

const MAX_READING = 2_000_000_000;

export class CreateMeterReplacementDto extends ReasonDto {
  @ApiProperty({ description: 'ID phòng' })
  @IsNotEmpty({ message: 'Phòng không được để trống' })
  @IsUUID('all', { message: 'roomId không hợp lệ' })
  roomId: string;

  @ApiProperty({ description: 'Loại công tơ', enum: MeterType })
  @IsNotEmpty({ message: 'Loại công tơ không được để trống' })
  @IsEnum(MeterType, { message: 'Loại công tơ chỉ gồm ELECTRICITY, WATER' })
  meterType: MeterType;

  @ApiProperty({ description: 'Ngày thay công tơ, không sau hôm nay; quyết định kỳ bị ảnh hưởng', example: '2026-12-01' })
  @IsNotEmpty({ message: 'Ngày thay không được để trống' })
  @IsDateOnly({ message: 'Ngày thay không hợp lệ' })
  @IsNotFutureDate(false, { message: 'Ngày thay không được sau hôm nay' })
  replacedOn: string;

  @ApiProperty({
    description: 'Chỉ số cuối của công tơ cũ lúc tháo; công tơ quay vòng về 0 thì là số lớn nhất công tơ hiện được',
    example: 1310,
  })
  @IsNotEmpty({ message: 'Chỉ số cuối công tơ cũ không được để trống' })
  @IsInt({ message: 'Chỉ số phải là số nguyên' })
  @Min(0, { message: 'Chỉ số không được âm' })
  @Max(MAX_READING, { message: 'Chỉ số quá lớn' })
  oldFinalReading: number;

  @ApiProperty({ description: 'Chỉ số đầu của công tơ mới lúc lắp (thường là 0)', example: 0 })
  @IsNotEmpty({ message: 'Chỉ số đầu công tơ mới không được để trống' })
  @IsInt({ message: 'Chỉ số phải là số nguyên' })
  @Min(0, { message: 'Chỉ số không được âm' })
  @Max(MAX_READING, { message: 'Chỉ số quá lớn' })
  newStartReading: number;
}

export class FindMeterReplacementsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Trạng thái', enum: ApprovalStatus })
  @IsOptional()
  @IsEnum(ApprovalStatus, { message: 'Trạng thái chỉ gồm PENDING, APPROVED, REJECTED, WITHDRAWN' })
  status?: ApprovalStatus;

  @ApiPropertyOptional({ description: 'ID phòng' })
  @IsOptional()
  @IsUUID('all', { message: 'roomId không hợp lệ' })
  roomId?: string;

  @ApiPropertyOptional({ description: 'Kỳ (YYYY-MM)', example: '2026-12' })
  @IsOptional()
  @IsPeriod({ message: 'Kỳ phải có dạng YYYY-MM' })
  period?: string;

  @ApiPropertyOptional({ description: 'Loại công tơ', enum: MeterType })
  @IsOptional()
  @IsEnum(MeterType, { message: 'Loại công tơ chỉ gồm ELECTRICITY, WATER' })
  meterType?: MeterType;
}
