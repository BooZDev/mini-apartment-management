import type { Metadata } from "next"
import { RefundsPageClient } from "@/components/refunds/refunds-page-client"

export const metadata: Metadata = {
  title: "Phiếu hoàn tiền",
  description: "Danh sách phiếu hoàn tiền trả thừa: trả lại người thuê hoặc cấn trừ sang hóa đơn khác.",
}

export default function RefundsPage() {
  return <RefundsPageClient />
}
