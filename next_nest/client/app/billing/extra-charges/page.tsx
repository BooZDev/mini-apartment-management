import type { Metadata } from "next"
import { ExtraChargesClient } from "@/components/billing/extra-charges-client"

export const metadata: Metadata = {
  title: "Khoản phát sinh · BlueMoon",
  description: "Thêm và xóa khoản phát sinh trước khi phát hành hóa đơn kỳ (US-16).",
}

export default function ExtraChargesPage() {
  return <ExtraChargesClient />
}
