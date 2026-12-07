import type { Metadata } from "next"
import { MeterReadingsWorkspace } from "@/components/meter-readings/meter-readings-workspace"

export const metadata: Metadata = {
  title: "Ghi chỉ số điện nước",
  description: "Ghi và cập nhật chỉ số điện, nước theo phòng và kỳ hóa đơn.",
}

export default function UtilitiesPage() {
  return <MeterReadingsWorkspace />
}
