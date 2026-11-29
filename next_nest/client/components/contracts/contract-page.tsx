"use client"

import Link from "next/link"
import { AuthGate } from "@/components/auth/auth-gate"
import { Button } from "@/components/ui/button"
import { useRoom } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import { canManageRooms } from "@/lib/types/auth"
import { ContractForm } from "./contract-form"

export function ContractPage({ roomId, contractId }: { roomId: string; contractId?: string }) {
  const title = contractId ? "Sửa hợp đồng thuê" : "Lập hợp đồng thuê"
  return (
    <AuthGate breadcrumbs={[{ label: "Căn hộ & Phòng trọ", href: "/rooms" }, { label: title }]}
      allow={(user) => canManageRooms(user.roles)}>
      {() => <RoomContract roomId={roomId} contractId={contractId} title={title} />}
    </AuthGate>
  )
}

function RoomContract({ roomId, contractId, title }: { roomId: string; contractId?: string; title: string }) {
  const room = useRoom(roomId)
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-8">
      <header>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {room.data && <p className="text-muted-foreground">Phòng {room.data.code} · Tầng {room.data.floor} · {room.data.areaM2} m²</p>}
      </header>
      {room.isPending ? <p>Đang tải thông tin phòng…</p> : room.isError ? (
        <p role="alert">{errorMessage(room.error, "Không tải được thông tin phòng")}</p>
      ) : room.data.isUnderMaintenance && !contractId ? (
        <p role="alert">Phòng đang bảo trì</p>
      ) : <ContractForm room={room.data} contractId={contractId} />}
      {(room.isError || room.data?.isUnderMaintenance) && (
        <Button asChild variant="outline"><Link href="/rooms">Quay lại danh sách phòng</Link></Button>
      )}
    </main>
  )
}
