import type { z } from "zod"
import { userFormSchema } from "@/lib/validations/user.schema"

// Cùng ràng buộc số điện thoại, email như khi tạo tài khoản; để trống là xóa
export const profileFormSchema = userFormSchema.pick({ phone: true, email: true })

export type ProfileFormInput = z.input<typeof profileFormSchema>
export type ProfileFormValues = z.output<typeof profileFormSchema>
