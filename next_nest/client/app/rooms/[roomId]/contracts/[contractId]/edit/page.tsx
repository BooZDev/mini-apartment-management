import type { Metadata } from "next"
import { ContractPage } from "@/components/contracts/contract-page"

export const metadata: Metadata = { title: "Sửa hợp đồng thuê" }

export default async function EditContractPage({
  params,
}: {
  params: Promise<{ roomId: string; contractId: string }>
}) {
  const { roomId, contractId } = await params
  return <ContractPage roomId={roomId} contractId={contractId} />
}
