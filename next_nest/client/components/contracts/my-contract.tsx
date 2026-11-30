"use client"

import { Info } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useMyContract } from "@/hooks/use-contracts"
import { errorMessage } from "@/lib/api"
import { formatVnDate } from "@/lib/format"
import type { User } from "@/lib/types/auth"
import { ContractDetailView } from "./contract-detail-view"

/** TEN-06: người thuê xem hợp đồng của mình, chỉ thấy họ tên người cùng phòng. */
export function MyContract({ user }: { user: User }) {
  const contractQuery = useMyContract()

  if (contractQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (contractQuery.isError || !contractQuery.data) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{errorMessage(contractQuery.error, "Không thể tải hợp đồng của bạn")}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => contractQuery.refetch()}>
            Thử lại
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-6">
      {user.status === "READ_ONLY" && (
        <Alert>
          <Info className="size-4" />
          <AlertDescription>
            Hợp đồng đã kết thúc. Tài khoản chỉ còn quyền xem
            {user.tenant?.readOnlyUntil ? ` đến hết ngày ${formatVnDate(user.tenant.readOnlyUntil)}` : ""}.
          </AlertDescription>
        </Alert>
      )}
      <ContractDetailView contract={contractQuery.data} title="Hợp đồng thuê của tôi" />
    </div>
  )
}
