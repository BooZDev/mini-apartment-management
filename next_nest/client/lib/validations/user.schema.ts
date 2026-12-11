import { z } from "zod"
import { STAFF_ROLES } from "@/lib/types/users"

export const USER_VALIDATION_SUMMARY =
  "Vui lòng nhập đầy đủ thông tin tài khoản hợp lệ (tên đăng nhập, họ tên và ít nhất một vai trò)!"

// Khớp CreateUserDto của API
const USERNAME_REGEX = /^[A-Za-z0-9._]{3,50}$/
const PHONE_REGEX = /^0\d{9}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const userFormSchema = z.object({
  username: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length > 0, { message: "Tên đăng nhập không được để trống" })
    .refine((val) => USERNAME_REGEX.test(val), {
      message: "Tên đăng nhập gồm 3 đến 50 ký tự: chữ không dấu, số, dấu chấm, gạch dưới",
    }),
  fullName: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length > 0, { message: "Họ tên không được để trống" })
    .refine((val) => val.length <= 100, { message: "Họ tên tối đa 100 ký tự" }),
  phone: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val === "" || PHONE_REGEX.test(val), {
      message: "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0",
    }),
  email: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val === "" || (EMAIL_REGEX.test(val) && val.length <= 150), {
      message: "Email không hợp lệ (tối đa 150 ký tự)",
    }),
  roles: z.array(z.enum(STAFF_ROLES)).min(1, "Cần ít nhất một vai trò"),
})

export type UserFormInput = z.input<typeof userFormSchema>
export type UserFormValues = z.output<typeof userFormSchema>

// Sửa họ tên, SĐT, email (không đổi username, vai trò đổi ở chức năng gán lại vai trò)
export const userEditSchema = userFormSchema.pick({ fullName: true, phone: true, email: true })

export type UserEditInput = z.input<typeof userEditSchema>
export type UserEditValues = z.output<typeof userEditSchema>

export const LOCK_REASON_MAX = 200
