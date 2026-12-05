import type { InvoiceStatus } from "@/lib/types/billing"

export type SearchType = "rooms" | "occupants" | "invoices"

export type SearchRoomItem = {
  id: string
  code: string
  status: "OCCUPIED" | "VACANT" | "MAINTENANCE"
}

export type SearchOccupantItem = {
  id: string
  fullName: string
  roomCode: string
  /** Chỉ trả về khi người dùng có vai trò MANAGER. */
  phone?: string | null
}

export type SearchInvoiceItem = {
  id: string
  code: string
  roomCode: string
  status: InvoiceStatus
}

export type GlobalSearchResult = {
  rooms?: SearchRoomItem[]
  occupants?: SearchOccupantItem[]
  invoices?: SearchInvoiceItem[]
}

export type GlobalSearchQuery = {
  q: string
  types?: SearchType[]
}
