"use client"

import { ArrowLeft, CalendarPlus, KeyRound, Layers, Pencil, Users } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { AuthGate } from "@/components/auth/auth-gate"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useContract } from "@/hooks/use-contracts"
import { errorMessage, errorStatus } from "@/lib/api"
import { canManageRooms, canViewContracts, type User } from "@/lib/types/auth"
import { getOccupantVisibility } from "@/lib/types/occupants"
import { ResetPasswordDialog, type ResetPasswordTarget } from "@/components/users/reset-password-dialog"
import { ContractDetailView } from "./contract-detail-view"
import { EndContractDialog } from "./end-contract-dialog"
import { RenewContractDialog } from "./renew-contract-dialog"
import { UpdateServicesDialog } from "./update-services-dialog"

const BREADCRUMBS = [
  { label: "Quản lý vận hành" },
  { label: "Hợp đồng thuê", href: "/contracts" },
  { label: "Chi tiết hợp đồng" },
]

export function ContractDetailPage({ contractId }: { contractId: string }) {
  return (
    <AuthGate breadcrumbs={BREADCRUMBS} allow={(user) => canViewContracts(user.roles)}>
      {(user) => <ContractDetailContent user={user} contractId={contractId} />}
    </AuthGate>
  )
}

function BackLink() {
  return (
    <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
      <Link href="/contracts">
        <ArrowLeft className="size-4" />
        Danh sách hợp đồng
      </Link>
    </Button>
  )
}

function ContractDetailContent({ user, contractId }: { user: User; contractId: string }) {
  const contractQuery = useContract(contractId)
  const [resetTarget, setResetTarget] = useState<ResetPasswordTarget | null>(null)
  const [lifecycleAction, setLifecycleAction] = useState<"renew" | "end" | "services" | null>(null)
  const canManage = canManageRooms(user.roles)
  const visibility = getOccupantVisibility(user.roles)
  const canViewOccupants = visibility === "FULL" || visibility === "BASIC"

  if (contractQuery.isLoading) {
    return (
      <div className="space-y-6">
        <BackLink />
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (contractQuery.isError || !contractQuery.data) {
    const notFound = errorStatus(contractQuery.error) === 404
    return (
      <div className="space-y-4">
        <BackLink />
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>
              {notFound ? "Không tìm thấy hợp đồng này." : errorMessage(contractQuery.error, "Không thể tải hợp đồng")}
            </span>
            {!notFound && (
              <Button type="button" variant="outline" size="sm" onClick={() => contractQuery.refetch()}>
                Thử lại
              </Button>
            )}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const contract = contractQuery.data
  const title = contract.contractNumber ? `Hợp đồng ${contract.contractNumber}` : `Hợp đồng phòng ${contract.roomCode}`

  return (
    <div className="space-y-4">
      <BackLink />
      <ContractDetailView
        contract={contract}
        title={title}
        servicesAction={
          canManage && contract.status !== "ENDED" ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setLifecycleAction("services")}>
              <Layers className="size-4" />
              Cập nhật dịch vụ
            </Button>
          ) : undefined
        }
        actions={
          <>
            {canViewOccupants && contract.status !== "ENDED" && (
              <Button asChild variant="outline" className="h-9">
                <Link href={`/rooms/${contract.roomId}/occupants`}>
                  <Users className="size-4" />
                  Người ở của phòng
                </Link>
              </Button>
            )}
            {canManage && (
              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() =>
                  setResetTarget({
                    userId: contract.tenantUserId,
                    accountLabel: `người thuê ${contract.primaryTenant.fullName}, phòng ${contract.roomCode}`,
                  })
                }
              >
                <KeyRound className="size-4" />
                Đặt lại mật khẩu người thuê
              </Button>
            )}
            {canManage && contract.status !== "ENDED" && (
              <>
                <Button type="button" variant="outline" className="h-9" onClick={() => setLifecycleAction("renew")}>
                  <CalendarPlus className="size-4" />
                  Gia hạn
                </Button>
                <Button type="button" variant="destructive" className="h-9" onClick={() => setLifecycleAction("end")}>
                  {contract.status === "UPCOMING" ? "Hủy hợp đồng" : "Kết thúc hợp đồng"}
                </Button>
              </>
            )}
            {canManage && contract.status !== "ENDED" && (
              <Button asChild className="h-9">
                <Link href={`/rooms/${contract.roomId}/contracts/${contract.id}/edit`}>
                  <Pencil className="size-4" />
                  Sửa hợp đồng
                </Link>
              </Button>
            )}
          </>
        }
      />
      {canManage && lifecycleAction === "renew" && <RenewContractDialog contract={contract} onClose={() => setLifecycleAction(null)} />}
      {canManage && lifecycleAction === "end" && <EndContractDialog contract={contract} onClose={() => setLifecycleAction(null)} />}
      {canManage && lifecycleAction === "services" && <UpdateServicesDialog contract={contract} onClose={() => setLifecycleAction(null)} />}
      {canManage && <ResetPasswordDialog target={resetTarget} onClose={() => setResetTarget(null)} />}
    </div>
  )
}
