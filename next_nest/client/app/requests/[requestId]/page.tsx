import type { Metadata } from "next"
import { ManagerRequestDetailClient } from "@/components/tenant-requests/manager-request-detail-client"

export const metadata: Metadata = { title: "Chi tiết yêu cầu người ở" }

export default async function ManagerRequestDetailPage({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params
  return <ManagerRequestDetailClient requestId={requestId} />
}
