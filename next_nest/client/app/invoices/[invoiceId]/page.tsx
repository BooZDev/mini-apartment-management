import type { Metadata } from "next"
import { InvoiceDetailPageClient } from "@/components/invoices/invoice-detail-page-client"

export const metadata: Metadata = {
  title: "Chi tiết hóa đơn",
  description: "Xem chi tiết các khoản thu đã chốt, điều chỉnh và thanh toán của hóa đơn.",
}

export default async function InvoiceDetailPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params
  return <InvoiceDetailPageClient invoiceId={invoiceId} />
}
