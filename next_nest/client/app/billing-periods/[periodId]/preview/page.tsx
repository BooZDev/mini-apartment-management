import type { Metadata } from "next"
import { BillingPreviewPageClient } from "@/components/billing/billing-preview-page-client"

export const metadata: Metadata = {
  title: "Xem trước & Phát hành hóa đơn",
  description: "Xem trước hóa đơn tháng của từng phòng trước khi phát hành chính thức.",
}

export default async function BillingPreviewPage({ params }: { params: Promise<{ periodId: string }> }) {
  const { periodId } = await params
  return <BillingPreviewPageClient periodId={periodId} />
}
