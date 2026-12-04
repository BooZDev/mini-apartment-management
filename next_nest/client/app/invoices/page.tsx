import type { Metadata } from "next"
import { Suspense } from "react"
import { InvoicesPageClient } from "@/components/invoices/invoices-page-client"

export const metadata: Metadata = {
  title: "Danh sách hóa đơn",
  description: "Tra cứu hóa đơn tháng và hóa đơn thanh lý đã phát hành.",
}

export default function InvoicesPage() {
  return (
    <Suspense>
      <InvoicesPageClient />
    </Suspense>
  )
}
