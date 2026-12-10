import { AppException, type ErrorBody } from 'src/common/exceptions/app.exception';
import { createValidationPipe } from 'src/common/pipes/validation.pipe';
import { CreateChargeTypeDto } from 'src/charge-types/dto/create-charge-type.dto';

// Đặc tả mục lỗi dữ liệu vào: sai kiểu hoặc sai định dạng thì báo lỗi đó trước OUT_OF_RANGE, TOO_SHORT, TOO_LONG
describe('ValidationPipe: thứ tự báo lỗi của một trường', () => {
  const pipe = createValidationPipe();

  async function detailOf(body: Record<string, unknown>, field: string) {
    try {
      await pipe.transform(body, { type: 'body', metatype: CreateChargeTypeDto });
    } catch (error) {
      const response = (error as AppException).getResponse() as ErrorBody;
      return response.details.find((d) => d.field === field);
    }
    throw new Error('Dữ liệu sai nhưng không bị từ chối');
  }

  it('trường có @IsString và @Length nhận số thì báo sai kiểu, không báo độ dài', async () => {
    expect(await detailOf({ name: 123 }, 'name')).toMatchObject({ message: 'Tên khoản thu không hợp lệ' });
    expect(await detailOf({ name: 'Internet', unit: 5 }, 'unit')).toMatchObject({ message: 'Đơn vị không hợp lệ' });
  });

  it('chuỗi quá dài vẫn báo lỗi độ dài', async () => {
    expect(await detailOf({ name: 'A'.repeat(51) }, 'name')).toMatchObject({ message: 'Tên khoản thu tối đa 50 ký tự' });
  });
});
