import type { Metadata } from "next"
import { ContractsPageClient } from "@/components/contracts/contracts-page-client"

export const metadata: Metadata = {
  title: "Hợp đồng thuê",
  description: "Danh sách hợp đồng thuê, thời hạn, giá thuê và tình trạng hiệu lực.",
}

export default function ContractsPage() {
  return <ContractsPageClient />
}
