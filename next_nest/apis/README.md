# apis: máy chủ NestJS

NestJS 12, TypeORM, PostgreSQL trên Supabase (chỉ dùng CSDL, xác thực tự làm). Đặc tả: `report/api/API-Specification.md` (109 endpoint); lược đồ: `supabase/migrations`.

## Chạy

```bash
pnpm install
cp .env.example .env        # điền DATABASE_URL, JWT_SECRET
pnpm dev                    # http://localhost:3001/api/v1, Swagger: /server-api
```

Chưa có Supabase thì chạy `pnpm db:test`: CSDL trong bộ nhớ, đủ migration và tài khoản mẫu (mật khẩu `ashes1234`), cổng 54329. Khi đó đặt `DATABASE_SSL=false`, `DATABASE_POOL_MAX=1`, `COOKIE_SECURE=false`.

## Chạy bằng Docker

CSDL là Postgres của Supabase CLI; API và giao diện chạy trong container (`next_nest/docker-compose.yml`).

```bash
cd next_nest
npx supabase start            # CSDL cổng 54422, chạy migration và seed.sql
cp .env.example .env          # điền JWT_SECRET
docker compose up --build     # giao diện http://localhost:3000, API http://localhost:3001/api/v1
pnpm --dir apis db:demo       # (tùy chọn) nạp dữ liệu demo qua API
```

Tắt bằng `docker compose down` rồi `npx supabase stop`. Ảnh `apis/Dockerfile` cũng dùng cho Railway: đặt thư mục gốc là `next_nest/apis`, khai báo `DATABASE_URL` (Supabase cloud), `JWT_SECRET`, `CORS_ORIGINS` (địa chỉ Vercel), `TRUST_PROXY=1` trong biến môi trường của Railway; Railway tự đặt `PORT`.

## Triển khai lần đầu: tài khoản quản trị

`npx supabase db push` chỉ chạy migration, không chạy `seed.sql`, nên CSDL mới chưa có tài khoản nào. Tạo quản trị viên đầu tiên bằng lệnh dưới, chạy một lần, với cùng biến môi trường của API (`DATABASE_URL`, `DATABASE_SSL`, `JWT_SECRET`...):

```bash
pnpm build
pnpm admin:create --username quantri.chinh --full-name "Nguyễn Văn A"
# trong ảnh Docker (Railway): node dist/cli/create-admin.js --username quantri.chinh --full-name "Nguyễn Văn A"
```

- Lệnh in mật khẩu tạm ngẫu nhiên **một lần** ra màn hình; lần đăng nhập đầu hệ thống bắt đổi mật khẩu. Chạy tay trong terminal, không đặt làm bước tự động khi deploy (mật khẩu tạm sẽ nằm trong log deploy). Không nhận mật khẩu qua tham số để mật khẩu không nằm lại trong lịch sử lệnh.
- Chỉ tạo được khi CSDL chưa có quản trị viên nào đang hoạt động; đã có thì tạo thêm trong ứng dụng (USR-02). Mọi quản trị viên đều bị khóa thì lệnh này cũng dùng để lấy lại quyền quản trị.
- Ghi nhật ký `USER_CREATED`, người thực hiện là "Hệ thống".
- Ở production (`NODE_ENV=production`), API báo lỗi trong log khi khởi động nếu còn tài khoản đang hoạt động dùng mật khẩu mẫu của `seed.sql`; lệnh `admin:create` cũng cảnh báo. Gặp cảnh báo này thì khóa (USR-06) hoặc đặt lại mật khẩu (USR-08) các tài khoản đó.

## Dữ liệu thử cho nhóm

`pnpm db:demo` nạp đủ dữ liệu để thử mọi màn hình. Dữ liệu tạo qua API nên số tiền, trạng thái đều đúng quy tắc nghiệp vụ; ngày tính theo hôm nay, gồm 3 kỳ: hai tháng trước, tháng trước, tháng này. Script chỉ chạy trên CSDL chưa có phòng.

```bash
pnpm db:test      # cửa sổ 1: CSDL mới, dữ liệu mất khi tắt
pnpm dev          # cửa sổ 2
pnpm db:demo      # cửa sổ 3: khoảng 15 giây; API khác địa chỉ thì thêm địa chỉ, ví dụ pnpm db:demo http://localhost:3101
```

Mật khẩu mọi tài khoản là `ashes1234`, riêng `nguoithue_p302` dùng mật khẩu tạm in ở cuối lệnh.

| Tài khoản | Vai trò | Dùng để thử |
|---|---|---|
| `quantri01` | Quản trị hệ thống | Tài khoản, vai trò, khóa và mở khóa |
| `chunha01` | Chủ nhà | Bảng giá, báo cáo, duyệt phiếu điều chỉnh và yêu cầu hủy |
| `quanly01` | Quản lý | Phòng, hợp đồng, người ở, chỉ số, phát hành hóa đơn, yêu cầu của người thuê |
| `ketoan01` | Kế toán | Lịch thu, thanh toán, phiếu điều chỉnh, khoản chi |
| `chuquanly01` | Chủ nhà và Quản lý | Tài khoản nhiều vai trò |
| `nguoithue_p101`, `nguoithue_p102`, `nguoithue_p201`, `nguoithue_p202` | Người thuê | Cổng người thuê, gửi yêu cầu |
| `nguoithue_p301` | Người thuê | Hợp đồng đã thanh lý, chế độ chỉ đọc |
| `nguoithue_p302` | Người thuê | Hợp đồng sắp hiệu lực, đổi mật khẩu lần đầu |
| `ketoan_cu` | Kế toán | Tài khoản đã khóa |

| Phòng | Tình huống |
|---|---|
| P101 | Thuê từ hai tháng trước, 2 người, gửi xe và internet; hóa đơn tháng này có khoản phát sinh, chưa trả, sắp đến hạn; 2 yêu cầu chờ xử lý |
| P102 | Hợp đồng bắt đầu giữa tháng nên tháng đầu tính theo ngày; 1 người đã rời đi; hóa đơn tháng trước trả một phần, quá hạn, có phiếu điều chỉnh chờ duyệt; kỳ này đủ chỉ số nhưng chưa phát hành |
| P201 | 3 người, 2 xe; tháng trước có khoản phát sinh, thanh toán đang chờ duyệt hủy; tháng này trả một phần |
| P202 | Hóa đơn tháng trước quá hạn, đã giảm 100.000 đ; kỳ này thiếu chỉ số nước; có người mới vào hôm nay; yêu cầu sửa thông tin đang chờ |
| P301 | Thanh lý hôm nay: hóa đơn thanh lý, cấn trừ tiền cọc, còn nợ |
| P302 | Hợp đồng bắt đầu sau 7 ngày |
| P103 | Đang bảo trì |
| P104, P203, P303 | Còn trống |

Ngoài ra có lịch sử đơn giá (điện tăng từ tháng trước; nước tăng từ tháng sau, chưa dùng nên xóa được), 5 khoản chi trong 3 tháng, thông báo hóa đơn cho người thuê.

## Kiểm thử

| Lệnh | Nội dung |
|---|---|
| `pnpm test` | Unit test: tính tiền, ngày giờ, mật khẩu, tìm không dấu, trạng thái tài khoản, ánh xạ lỗi, kiểm tra dữ liệu vào |
| `pnpm test:e2e` | Gọi API thật trên CSDL thử vừa khởi tạo, đủ các luồng nghiệp vụ. API chạy cổng 3101 với `TRUST_PROXY=1`, `COOKIE_SECURE=false`, `DATABASE_POOL_MAX=1`, `SCHEDULER=false` |
| `pnpm lint` | oxlint có kiểm tra kiểu |

CI GitHub Actions (`.github/workflows/ci.yml`) chạy cho mọi pull request và mọi lần push vào `dev`, `main`: phía API chạy tsc, `pnpm lint`, `pnpm test`, build và `pnpm test:e2e` trên CSDL thử; phía giao diện chạy `next typegen`, tsc, `pnpm lint`, build rồi khởi động thử bản build.

## Cấu trúc

```
src/
  config/       biến môi trường, TypeORM
  entities/     entity khớp migration
  common/       mã lỗi, bộ lọc lỗi, khuôn phản hồi, middleware, decorator kiểm tra dữ liệu
  auth/         Passport local + JWT, refresh token, guard, Public, Roles
  billing/      tính hóa đơn tháng và thanh lý, kỳ hóa đơn
  cli/          lệnh chạy tay: tạo quản trị viên đầu tiên
  scheduler/    tác vụ hằng ngày: hóa đơn tiền phòng theo chu kỳ, thông báo hạn thanh toán, ẩn dữ liệu cá nhân sau 1 năm, dọn phiên hết hạn
  <module>/     controller, service, dto/, enums/ theo nhóm API
```

## Bảo mật

- Access token 15 phút và refresh token xoay vòng, đều trong cookie `HttpOnly`, `SameSite=Lax`, `Secure`; token cũ bị dùng lại thì hủy phiên.
- bcrypt cost 12; sai 5 lần trong 15 phút với cùng tên đăng nhập từ cùng IP thì tạm chặn tên đăng nhập đó trên IP đó 15 phút; giới hạn yêu cầu theo IP.
- Mặc định mọi route cần đăng nhập; vai trò đọc lại từ CSDL ở mỗi yêu cầu; người thuê chỉ thấy dữ liệu hợp đồng của mình.
- Kiểm tra `Origin` khi ghi dữ liệu; trường lạ bị từ chối; SQL dùng tham số ràng buộc.
- Thao tác tiền trong một giao dịch, khóa dòng trước khi kiểm tra; số còn nợ do CSDL tính; chống gửi lặp bằng `Idempotency-Key`.
- Lỗi không lường trước chỉ trả thông báo chung; Swagger tắt ở production.

Giới hạn theo IP nằm trong bộ nhớ: chạy một instance.
