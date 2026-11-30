import type { z } from "zod"
import { userFormSchema } from "@/lib/validations/user.schema"

// USR-09: cùng ràng buộc số điện thoại, email với USR-02; để trống là xóa
export const profileFormSchema = userFormSchema.pick({ phone: true, email: true })

export type ProfileFormInput = z.input<typeof profileFormSchema>
export type ProfileFormValues = z.output<typeof profileFormSchema>
