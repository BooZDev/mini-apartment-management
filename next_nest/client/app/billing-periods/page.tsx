import type { Metadata } from "next"
import { BillingPeriodsPageClient } from "@/components/billing/billing-periods-page-client"

export const metadata: Metadata = {
  title: "Kỳ thu & Lập hóa đơn",
  description: "Lên lịch kỳ thu, thiết lập lịch thu mặc định và lập hóa đơn tháng cho các phòng đang thuê.",
}

export default function BillingPeriodsPage() {
  return <BillingPeriodsPageClient />
}
