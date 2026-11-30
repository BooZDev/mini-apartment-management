import type { Metadata } from "next"
import { ChargeTypesWorkspace } from "@/components/charge-types/charge-types-workspace"

export const metadata: Metadata = {
  title: "Bảng giá khoản thu | Quản lý BĐS",
  description: "Thiết lập khoản thu và đơn giá có ngày hiệu lực (US-13)",
}

export default function ChargeTypesPage() {
  return <ChargeTypesWorkspace />
}
