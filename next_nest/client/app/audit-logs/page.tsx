import type { Metadata } from "next"
import { AuditLogsPageClient } from "@/components/audit-logs/audit-logs-page-client"

export const metadata: Metadata = {
  title: "Nhật ký hoạt động",
  description: "Nhật ký các thao tác về tiền và việc xem, xuất dữ liệu cá nhân dành cho Chủ nhà.",
}

export default function AuditLogsPage() {
  return <AuditLogsPageClient />
}
