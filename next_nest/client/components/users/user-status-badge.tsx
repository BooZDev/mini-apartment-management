import { Badge } from "@/components/ui/badge"
import type { UserStatus } from "@/lib/types/auth"
import { USER_STATUS_LABELS } from "@/lib/types/users"
import { cn } from "@/lib/utils"

const STATUS_STYLES: Record<UserStatus, string> = {
  ACTIVE: "border-primary/20 bg-secondary text-primary",
  READ_ONLY: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200",
  LOCKED: "border-destructive/20 bg-destructive/10 text-destructive",
}

export function UserStatusBadge({ status, className }: { status: UserStatus; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn("h-6 rounded-md px-2.5 text-xs font-medium", STATUS_STYLES[status], className)}
    >
      {USER_STATUS_LABELS[status]}
    </Badge>
  )
}
