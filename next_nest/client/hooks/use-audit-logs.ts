"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getAuditLogs } from "@/lib/api/audit-logs"
import type { AuditLogQuery } from "@/lib/types/audit-logs"

export const auditLogKeys = {
  all: ["audit-logs"] as const,
  list: (params: AuditLogQuery) => ["audit-logs", params] as const,
}

export function useAuditLogs(params: AuditLogQuery, enabled = true) {
  return useQuery({
    queryKey: auditLogKeys.list(params),
    queryFn: () => getAuditLogs(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}
