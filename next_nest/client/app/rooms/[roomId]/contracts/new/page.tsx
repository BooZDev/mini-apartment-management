import { ContractPage } from "@/components/contracts/contract-page"

export default async function NewContractPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params
  return <ContractPage roomId={roomId} />
}
