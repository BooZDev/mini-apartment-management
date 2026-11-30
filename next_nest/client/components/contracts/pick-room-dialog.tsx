"use client"

import { ArrowRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRooms } from "@/hooks/use-rooms"
import { errorMessage } from "@/lib/api"
import type { Room } from "@/lib/types/room"

/** Tình trạng phòng khi chọn để lập hợp đồng (CTR-02). */
function roomHint(room: Room): { label: string; disabled: boolean } {
  if (room.isUnderMaintenance) return { label: "Đang bảo trì", disabled: true }
  // Hợp đồng nối tiếp không được trùng thời hạn; API kiểm tra khi lưu
  if (room.upcomingContract) return { label: "Có hợp đồng sắp hiệu lực, lập nối tiếp", disabled: false }
  if (room.activeContract) return { label: "Đang thuê, lập nối tiếp", disabled: false }
  return { label: "Phòng trống", disabled: false }
}

/** Chọn phòng rồi chuyển sang màn lập hợp đồng của phòng đó. */
export function PickRoomDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <PickRoomContent onClose={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function PickRoomContent({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [roomId, setRoomId] = useState("")
  const roomsQuery = useRooms({ pageSize: 100, sort: "code" })
  const rooms = roomsQuery.data?.data ?? []
  const selectable = rooms.filter((room) => !roomHint(room).disabled)

  const goToForm = () => {
    if (!roomId) return
    onClose()
    router.push(`/rooms/${roomId}/contracts/new`)
  }

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Lập hợp đồng thuê</DialogTitle>
        <DialogDescription>Chọn phòng cần nhập hợp đồng đã ký. Phòng đang bảo trì không lập được hợp đồng.</DialogDescription>
      </DialogHeader>

      {roomsQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(roomsQuery.error, "Không thể tải danh sách phòng")}</AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="pick-room">Phòng</Label>
          <Select value={roomId} onValueChange={setRoomId} disabled={roomsQuery.isLoading}>
            <SelectTrigger id="pick-room" className="w-full data-[size=default]:h-10">
              <SelectValue placeholder={roomsQuery.isLoading ? "Đang tải danh sách phòng..." : "Chọn phòng"} />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              {rooms.map((room) => {
                const hint = roomHint(room)
                return (
                  <SelectItem key={room.id} value={room.id} disabled={hint.disabled}>
                    <span className="font-semibold">{room.code}</span>
                    <span className="text-xs text-muted-foreground">{hint.label}</span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
          {!roomsQuery.isLoading && selectable.length === 0 && (
            <p className="text-xs text-muted-foreground">Hiện không có phòng nào lập được hợp đồng.</p>
          )}
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Hủy
        </Button>
        <Button type="button" onClick={goToForm} disabled={!roomId}>
          Tiếp tục
          <ArrowRight className="size-4" />
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}
