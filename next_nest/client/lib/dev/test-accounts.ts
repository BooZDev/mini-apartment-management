import type { Role } from "@/lib/types/auth"

export type TestAccount = {
  username: string
  fullName: string
  roles: Role[]
  /** Ghi chú để biết tài khoản này dùng thử tình huống gì */
  note?: string
}

/** Tài khoản có sẵn sau `supabase db reset` hoặc `pnpm db:test` (supabase/seed.sql). */
export const SEED_ACCOUNTS: TestAccount[] = [
  { username: "quantri01", fullName: "Quản trị hệ thống", roles: ["SYSTEM_ADMIN"] },
  { username: "chunha01", fullName: "Chủ nhà", roles: ["OWNER"] },
  { username: "quanly01", fullName: "Quản lý", roles: ["MANAGER"] },
  { username: "ketoan01", fullName: "Kế toán", roles: ["ACCOUNTANT"] },
  { username: "chuquanly01", fullName: "Chủ nhà kiêm quản lý", roles: ["OWNER", "MANAGER"], note: "Hai vai trò" },
]

/** Tài khoản chỉ có sau khi chạy `pnpm db:demo` (apis/scripts/seed-demo.mjs). */
export const DEMO_ACCOUNTS: TestAccount[] = [
  { username: "nguoithue_p101", fullName: "Nguyễn Văn An", roles: ["TENANT"], note: "Phòng P101" },
  { username: "nguoithue_p102", fullName: "Trần Thị Bình", roles: ["TENANT"], note: "Phòng P102, có hóa đơn quá hạn" },
  { username: "nguoithue_p201", fullName: "Phạm Minh Châu", roles: ["TENANT"], note: "Phòng P201" },
  { username: "nguoithue_p202", fullName: "Hoàng Thị Dung", roles: ["TENANT"], note: "Phòng P202" },
  { username: "nguoithue_p301", fullName: "Võ Văn Em", roles: ["TENANT"], note: "Hợp đồng đã thanh lý, chỉ đọc 30 ngày" },
  { username: "ketoan_cu", fullName: "Nguyễn Thị Hằng", roles: ["ACCOUNTANT"], note: "Đã khóa, để thử thông báo tài khoản bị khóa" },
]
