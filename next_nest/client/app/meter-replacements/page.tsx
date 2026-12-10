import type { Metadata } from "next"
import { MeterReplacementsClient } from "@/components/meter-readings/meter-replacements-client"

export const metadata: Metadata = {
  title: "Phiếu thay công tơ",
  description: "Danh sách phiếu thay công tơ điện, nước; Chủ nhà duyệt hoặc từ chối.",
}

export default function MeterReplacementsPage() {
  return <MeterReplacementsClient />
}
