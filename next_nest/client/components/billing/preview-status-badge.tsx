import { AlertTriangle, CheckCircle2, Clock } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PREVIEW_ROOM_STATUS_LABELS, type PreviewRoomStatus } from "@/lib/types/billing"
import { cn } from "@/lib/utils"

const PREVIEW_STATUS_STYLES: Record<PreviewRoomStatus, string> = {
  READY: "border-primary/25 bg-primary/10 text-primary",
  SKIPPED:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
  ALREADY_ISSUED:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200",
}

const PREVIEW_STATUS_ICONS: Record<PreviewRoomStatus, typeof CheckCircle2> = {
  READY: Clock,
  SKIPPED: AlertTriangle,
  ALREADY_ISSUED: CheckCircle2,
}

export function PreviewStatusBadge({
  status,
  className,
}: {
  status: PreviewRoomStatus
  className?: string
}) {
  const Icon = PREVIEW_STATUS_ICONS[status]
  return (
    <Badge
      variant="outline"
      className={cn("h-6 gap-1 rounded-md px-2 text-xs font-medium", PREVIEW_STATUS_STYLES[status], className)}
    >
      <Icon className="size-3.5" />
      {PREVIEW_ROOM_STATUS_LABELS[status]}
    </Badge>
  )
}
