import type { Metadata } from "next"
import { TenantInvoiceDetailClient } from "@/components/tenant-billing/tenant-invoice-detail-client"

export const metadata: Metadata = {
  title: "Chi tiết hóa đơn",
  description: "Xem bảng kê chi tiết các khoản thu, điều chỉnh và lịch sử thanh toán của hóa đơn.",
}

export default async function TenantInvoiceDetailPage({
  params,
}: {
  params: Promise<{ invoiceId: string }>
}) {
  const { invoiceId } = await params
  return <TenantInvoiceDetailClient invoiceId={invoiceId} />
}
