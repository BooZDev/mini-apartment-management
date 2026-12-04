import type { Metadata } from "next"
import { Suspense } from "react"
import { PaymentsPageClient } from "@/components/payments/payments-page-client"

export const metadata: Metadata = {
  title: "Thanh toán",
  description: "Ghi nhận thanh toán hóa đơn và tra cứu lịch sử thu tiền theo phòng.",
}

export default function PaymentsPage() {
  return (
    <Suspense>
      <PaymentsPageClient />
    </Suspense>
  )
}
