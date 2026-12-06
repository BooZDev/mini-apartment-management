import type { Metadata } from "next"
import { AdjustmentsClient } from "@/components/billing/adjustments-client"

export const metadata: Metadata = {
  title: "Phiếu điều chỉnh hóa đơn · BlueMoon",
  description: "Lập và duyệt phiếu điều chỉnh cho hóa đơn đã phát hành (US-17).",
}

export default function AdjustmentsPage() {
  return <AdjustmentsClient />
}
