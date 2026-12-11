import { PartialType } from '@nestjs/swagger';
import { ContractTermsDto } from './create-contract.dto';

// Sửa lỗi nhập từ hợp đồng giấy; người ở sửa ở chức năng sửa người ở
export class UpdateContractDto extends PartialType(ContractTermsDto, { skipNullProperties: false }) {}
