import type { Metadata } from "next"
import { TenantRequestsPageClient } from "@/components/tenant-requests/tenant-requests-page-client"

export const metadata: Metadata = { title: "Yêu cầu của tôi", description: "Gửi và theo dõi yêu cầu thay đổi người ở." }

export default function TenantRequestsPage() {
  return <TenantRequestsPageClient />
}
