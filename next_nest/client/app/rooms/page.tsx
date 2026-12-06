import type { Metadata } from "next"
import { ROOM_STATUS_OPTIONS } from "@/lib/types/room"
import { RoomsPageClient } from "@/components/rooms/rooms-page-client"

export const metadata: Metadata = {
  title: "Danh sách phòng",
  description: "Danh sách phòng, diện tích, giá niêm yết và trạng thái bảo trì.",
}

export default async function RoomsPage({ searchParams }: {
  searchParams: Promise<{ status?: string | string[] }>
}) {
  const { status } = await searchParams
  const initialStatus = ROOM_STATUS_OPTIONS.find((option) => option.value === status)?.value
  return <RoomsPageClient key={initialStatus} initialStatus={initialStatus} />
}
