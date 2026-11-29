import type { Metadata } from "next"
import { ContractPage } from "@/components/contracts/contract-page"

export const metadata: Metadata = { title: "Lập hợp đồng thuê" }

export default async function NewContractPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params
  return <ContractPage roomId={roomId} />
}
