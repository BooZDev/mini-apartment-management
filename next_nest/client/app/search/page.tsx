import type { Metadata } from "next"
import { SearchPageClient } from "@/components/search/search-page-client"

export const metadata: Metadata = {
  title: "Tìm kiếm chung",
  description: "Tìm phòng, người ở và hóa đơn bằng tiếng Việt có dấu hoặc không dấu.",
}

export default function SearchPage() {
  return <SearchPageClient />
}
