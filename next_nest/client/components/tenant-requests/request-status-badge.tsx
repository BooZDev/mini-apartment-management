import { Badge } from "@/components/ui/badge"
import { STATUS_TONE, type StatusTone } from "@/lib/status-tone"
import { requestStatusLabel, type TenantRequestStatus, type TenantRequestType } from "@/lib/types/tenant-requests"
import { cn } from "@/lib/utils"

const TONES: Record<TenantRequestStatus, StatusTone> = {
  PENDING: "warning",
  NEW: "warning",
  IN_PROGRESS: "info",
  APPROVED: "success",
  DONE: "success",
  REJECTED: "neutral",
}

export function RequestStatusBadge({ type, status }: { type: TenantRequestType; status: TenantRequestStatus }) {
  return (
    <Badge variant="outline" className={cn("rounded-md", STATUS_TONE[TONES[status] ?? "neutral"])}>
      {requestStatusLabel(type, status)}
    </Badge>
  )
}
