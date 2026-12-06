import type { Metadata } from "next"
import { ManagerRequestsPageClient } from "@/components/tenant-requests/manager-requests-page-client"

export const metadata: Metadata = { title: "Yêu cầu cần xử lý", description: "Quản lý yêu cầu thay đổi người ở." }

export default function ManagerRequestsPage() {
  return <ManagerRequestsPageClient />
}
