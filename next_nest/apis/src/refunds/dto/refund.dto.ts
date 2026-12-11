import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';
import { Trim } from 'src/common/decorators/trim.decorator';
import { IsDateAfter, IsDateOnly, IsNotFutureDate } from 'src/common/decorators/validators.decorator';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';
import { MAX_MONEY } from 'src/rooms/dto/create-room.dto';

export enum RefundMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  // Cấn trừ vào hóa đơn còn nợ khác của cùng hợp đồng
  OFFSET = 'OFFSET',
}

export enum RefundStatus {
  VALID = 'VALID',
  // Đang có yêu cầu hủy chờ duyệt: vẫn tính vào số đã hoàn
  PENDING_CANCELLATION = 'PENDING_CANCELLATION',
  CANCELLED = 'CANCELLED',
}

export class CreateRefundDto {
  @ApiProperty({ description: 'Số tiền (đồng), lớn hơn 0, không vượt số trả thừa', example: 150000 })
  @IsNotEmpty({ message: 'Số tiền không được để trống' })
  @IsInt({ message: 'Số tiền phải là số nguyên (đồng)' })
  @Min(1, { message: 'Số tiền phải lớn hơn 0' })
  @Max(MAX_MONEY * 10, { message: 'Số tiền quá lớn' })
  amount: number;

  @ApiProperty({ description: 'Cách xử lý tiền trả thừa', enum: RefundMethod })
  @IsNotEmpty({ message: 'Cách hoàn tiền không được để trống' })
  @IsEnum(RefundMethod, { message: 'Cách hoàn tiền chỉ gồm CASH, BANK_TRANSFER, OFFSET' })
  method: RefundMethod;

  @ApiPropertyOptional({ description: 'Hóa đơn còn nợ của cùng hợp đồng được cấn trừ; bắt buộc khi OFFSET' })
  @IsOptional()
  @IsUUID('all', { message: 'targetInvoiceId không hợp lệ' })
  targetInvoiceId?: string;

  @ApiPropertyOptional({ description: 'Người nhận tiền khi trả lại; mặc định là người đứng tên hợp đồng' })
  @IsOptional()
  @Trim()
  @IsString({ message: 'Tên người nhận không hợp lệ' })
  @Length(1, 100, { message: 'Tên người nhận từ 1 đến 100 ký tự' })
  recipientName?: string;

  @ApiPropertyOptional({ description: 'Mã giao dịch chuyển khoản, tối đa 50 ký tự' })
  @IsOptional()
  @Trim({ emptyToNull: true })
  @IsString({ message: 'Mã giao dịch không hợp lệ' })
  @MaxLength(50, { message: 'Mã giao dịch tối đa 50 ký tự' })
  referenceCode?: string | null;

  @ApiProperty({ description: 'Ngày trả lại hoặc cấn trừ, không sau hôm nay', example: '2026-12-01' })
  @IsNotEmpty({ message: 'Ngày hoàn tiền không được để trống' })
  @IsDateOnly({ message: 'Ngày hoàn tiền không hợp lệ' })
  @IsNotFutureDate(false, { message: 'Ngày hoàn tiền không được sau hôm nay' })
  refundedOn: string;

  @ApiPropertyOptional({ description: 'Ghi chú, tối đa 500 ký tự' })
  @IsOptional()
  @Trim({ emptyToNull: true })
  @IsString({ message: 'Ghi chú không hợp lệ' })
  @MaxLength(500, { message: 'Ghi chú tối đa 500 ký tự' })
  note?: string | null;
}

export class FindRefundsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'ID hóa đơn trả thừa' })
  @IsOptional()
  @IsUUID('all', { message: 'invoiceId không hợp lệ' })
  invoiceId?: string;

  @ApiPropertyOptional({ description: 'ID hợp đồng' })
  @IsOptional()
  @IsUUID('all', { message: 'contractId không hợp lệ' })
  contractId?: string;

  @ApiPropertyOptional({ description: 'ID phòng' })
  @IsOptional()
  @IsUUID('all', { message: 'roomId không hợp lệ' })
  roomId?: string;

  @ApiPropertyOptional({ description: 'Cách hoàn tiền', enum: RefundMethod })
  @IsOptional()
  @IsEnum(RefundMethod, { message: 'Cách hoàn tiền không hợp lệ' })
  method?: RefundMethod;

  @ApiPropertyOptional({ description: 'Trạng thái phiếu', enum: RefundStatus })
  @IsOptional()
  @IsEnum(RefundStatus, { message: 'Trạng thái phiếu không hợp lệ' })
  status?: RefundStatus;

  @ApiPropertyOptional({ description: 'Từ ngày hoàn tiền', example: '2026-12-01' })
  @IsOptional()
  @IsDateOnly({ message: 'Từ ngày không hợp lệ' })
  fromDate?: string;

  @ApiPropertyOptional({ description: 'Đến ngày hoàn tiền', example: '2026-12-31' })
  @IsOptional()
  @IsDateOnly({ message: 'Đến ngày không hợp lệ' })
  @IsDateAfter('fromDate', false, { message: 'Đến ngày không được trước từ ngày' })
  toDate?: string;

  @ApiPropertyOptional({ description: 'Sắp xếp: refundedOn, amount, recordedAt; thêm - để giảm dần' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sort?: string;
}
