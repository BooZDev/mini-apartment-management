import { redirect } from "next/navigation"

export default async function RoomDetailRedirectPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params
  redirect(`/rooms?roomId=${encodeURIComponent(roomId)}`)
}
