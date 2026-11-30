import type { Metadata } from "next"
import { ContractDetailPage } from "@/components/contracts/contract-detail-page"

export const metadata: Metadata = { title: "Chi tiết hợp đồng" }

export default async function ContractPage({ params }: { params: Promise<{ contractId: string }> }) {
  const { contractId } = await params
  return <ContractDetailPage contractId={contractId} />
}
