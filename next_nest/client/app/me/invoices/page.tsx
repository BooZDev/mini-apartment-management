import type { Metadata } from "next"
import { TenantInvoicesPageClient } from "@/components/tenant-billing/tenant-invoices-page-client"

export const metadata: Metadata = {
  title: "Hóa đơn của tôi",
  description: "Xem danh sách hóa đơn đã phát hành, công nợ còn phải trả và lịch sử thanh toán của phòng.",
}

export default function TenantInvoicesPage() {
  return <TenantInvoicesPageClient />
}
