import type { Metadata } from "next"
import { ROOM_STATUS_OPTIONS } from "@/lib/types/room"
import { RoomsPageClient } from "@/components/rooms/rooms-page-client"

export const metadata: Metadata = {
  title: "Danh sách phòng",
  description: "Danh sách phòng, diện tích, giá niêm yết và trạng thái bảo trì.",
}

export default async function RoomsPage({ searchParams }: {
  searchParams: Promise<{ status?: string | string[]; roomId?: string | string[] }>
}) {
  const { status, roomId } = await searchParams
  const initialStatus = ROOM_STATUS_OPTIONS.find((option) => option.value === status)?.value
  const initialRoomId = typeof roomId === "string" && roomId.trim() !== "" ? roomId.trim() : undefined
  return (
    <RoomsPageClient
      key={`${initialStatus ?? ""}-${initialRoomId ?? ""}`}
      initialStatus={initialStatus}
      initialRoomId={initialRoomId}
    />
  )
}
