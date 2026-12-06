import { api, type Paginated } from "@/lib/api"
import type { AuditLog, AuditLogQuery } from "@/lib/types/audit-logs"

/** AUD-01: Tra cứu nhật ký (`OWNER`), mới nhất trước, chỉ đọc. */
export async function getAuditLogs(params: AuditLogQuery = {}): Promise<Paginated<AuditLog>> {
  const res = await api.get<Paginated<AuditLog>>("/audit-logs", { params })
  return res.data
}
