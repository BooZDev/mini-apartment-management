import { Badge } from "@/components/ui/badge"
import { CONTRACT_DISPLAY_LABELS, contractDisplayStatus, type Contract, type ContractDisplayStatus } from "@/lib/types/contracts"
import { cn } from "@/lib/utils"

const STATUS_STYLES: Record<ContractDisplayStatus, string> = {
  ACTIVE: "border-primary/20 bg-secondary text-primary",
  UPCOMING: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200",
  ENDED: "border-border bg-muted text-muted-foreground",
  CANCELLED: "border-destructive/20 bg-destructive/10 text-destructive",
}

export function ContractStatusBadge({
  contract,
  className,
}: {
  contract: Pick<Contract, "status" | "cancelledBeforeStart">
  className?: string
}) {
  const status = contractDisplayStatus(contract)
  return (
    <Badge variant="outline" className={cn("h-6 rounded-md px-2.5 text-xs font-medium", STATUS_STYLES[status], className)}>
      {CONTRACT_DISPLAY_LABELS[status]}
    </Badge>
  )
}

/** Nhãn "còn N ngày" cho hợp đồng đang hiệu lực sắp hết hạn. */
export function ExpiringBadge({ daysLeft, className }: { daysLeft: number; className?: string }) {
  const urgent = daysLeft <= 7
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-5 rounded-md px-1.5 text-[11px] font-medium",
        urgent
          ? "border-destructive/20 bg-destructive/10 text-destructive"
          : "border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200",
        className,
      )}
    >
      {daysLeft <= 0 ? "Hết hạn hôm nay" : `Còn ${daysLeft} ngày`}
    </Badge>
  )
}
