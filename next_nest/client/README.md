This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Header bảo mật

`next.config.ts` gắn cho mọi trang các header: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.

- Trang không nhúng được vào iframe của trang khác (chống clickjacking).
- Trình duyệt chỉ được gọi tới chính trang và địa chỉ API lấy từ `NEXT_PUBLIC_API_URL` **lúc build**. Đổi địa chỉ API thì phải build lại (Vercel, Docker đều vậy).
- Thêm dịch vụ bên ngoài (font, ảnh, script, API khác) thì khai báo thêm nguồn trong `contentSecurityPolicy` của `next.config.ts`, nếu không trình duyệt sẽ chặn và báo trong console.
- Không dùng `eval`, `new Function`. Zod được đặt `jitless` ở `app/providers.tsx` vì lý do này.

## Ô nhập ngày, tháng, tiền

Không dùng `<Input type="date">`, `type="month"` hay `type="number"` cho ngày và tiền: ô gốc của trình duyệt hiện theo ngôn ngữ của trình duyệt (Chrome tiếng Anh hiện 12/05/2026 cho ngày 5 tháng 12). Dùng các ô chung trong `components/ui`:

| Ô | Hiện | Giá trị trả về |
|---|---|---|
| `DateInput` | `dd/mm/yyyy`, người dùng gõ cả dấu gạch chéo, nút mở lịch tiếng Việt | `YYYY-MM-DD`, chuỗi rỗng khi gõ dở hoặc ngày không có thật |
| `MonthInput` | `Tháng MM/YYYY`, bảng chọn 12 tháng | `YYYY-MM` |
| `MoneyInput` | Chữ số liền `3500000` kèm chữ "đ", dòng nhỏ bên dưới hiện `3.500.000 đ`; `allowNegative` cho số âm | Chuỗi chữ số, ví dụ `"3500000"`, `"-200000"` |

- Có `value` thì ô do nơi dùng điều khiển, nhận giá trị mới qua `onValueChange`. Với react-hook-form, bọc bằng `Controller` và truyền `field.ref`, `field.value`, `field.onBlur`, `field.onChange`.
- Không có `value` thì dùng `defaultValue`; có `name` thì ô kèm một ô ẩn mang giá trị trên để form đọc bằng `FormData`.
- `min`, `max` khóa ngày ngoài khoảng trên lịch, và với form không có `noValidate` thì trình duyệt chặn gửi kèm thông báo tiếng Việt.
- Nhãn ô tiền ghi đơn vị "(đồng)", số tiền hiển thị dùng `formatVnd`, ngày hiển thị dùng `formatVnDate` (`lib/format.ts`).

## Kiểm tra gia hạn và thanh lý hợp đồng (US-09)

Dùng dữ liệu thử và đăng nhập bằng vai trò Quản lý. Vào **Hợp đồng thuê**, mở một hợp đồng rồi kiểm tra:

- **Gia hạn**. Ngày kết thúc mới phải sau ngày kết thúc hiện tại. Lưu phụ lục hợp lệ và kiểm tra ngày mới, lịch sử gia hạn trên cùng hợp đồng. Để trống giá thuê mới để giữ giá cũ.
- **Kết thúc hợp đồng**. Nhập ngày kết thúc thực tế, chốt điện nước theo phòng và thêm khoản phát sinh nếu có. Chọn **Xem trước thanh lý** để kiểm tra hóa đơn dự kiến, tiền cọc cấn trừ, tiền cọc trả lại và công nợ. Chọn **Sửa thông tin** để nhập lại và yêu cầu bản xem trước mới trước khi xác nhận.
- **Hủy hợp đồng**. Với hợp đồng chưa bắt đầu, kiểm tra ngày hủy là hôm nay và biểu mẫu ẩn chỉ số trả phòng. Nếu không có khoản phải thu, sau khi xác nhận hợp đồng hiện **Đã hủy** và không lập hóa đơn thanh lý.
- Với hợp đồng đã kết thúc hoặc khi đăng nhập bằng vai trò Kế toán hay Chủ nhà, kiểm tra các thao tác gia hạn và thanh lý được ẩn.

Luồng dùng các API hiện có CTR-07, CTR-08 và CTR-04. Bộ kiểm thử API được mô tả tại [README của API](../apis/README.md).

## Kiểm tra thu tiền phòng theo chu kỳ (US-21)

Dùng dữ liệu thử với phòng còn trống và các tài khoản Quản lý, Kế toán, người thuê.

1. Quản lý lập hợp đồng với chu kỳ **1 tháng**. Tiền phòng vẫn được tính trong hóa đơn tháng. Lập hợp đồng khác với chu kỳ **3 tháng** và kiểm tra đường dẫn đến hóa đơn kỳ thuê trên hộp thoại cấp tài khoản. Chi tiết hóa đơn ghi rõ khoảng ngày được thu.
2. Mở chi tiết hợp đồng 3 tháng, chọn **Gia hạn** và nhập chu kỳ mới **6 tháng**. Phụ lục hiện ngày áp dụng là ngày sau khi kết thúc thời hạn cũ. Chu kỳ hiện tại vẫn là 3 tháng trước ngày đó.
3. Kế toán lọc **Hóa đơn kỳ thuê** ở danh sách hóa đơn, sau đó dùng **Ghi nhận thanh toán** ở màn hình thanh toán để chọn hóa đơn cùng mã và thu một phần hoặc toàn bộ. Đối chiếu số tiền còn phải trả ở chi tiết hóa đơn.
4. Người thuê mở chi tiết hóa đơn kỳ thuê để xem khoảng ngày đã tính tiền phòng. Hóa đơn tháng trong khoảng đã được lập hóa đơn tiền phòng theo chu kỳ vẫn thu điện, nước và dịch vụ theo kỳ tháng.

Luồng dùng CTR-02, CTR-06, CTR-07, INV-01 và PAY-01 hiện có. Hóa đơn các chu kỳ sau do tác vụ định kỳ lập theo BR-26.
