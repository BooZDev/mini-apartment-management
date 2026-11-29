import { ContractPage } from "@/components/contracts/contract-page"

export default async function EditContractPage({
  params,
}: {
  params: Promise<{ roomId: string; contractId: string }>
}) {
  const { roomId, contractId } = await params
  return <ContractPage roomId={roomId} contractId={contractId} />
}
