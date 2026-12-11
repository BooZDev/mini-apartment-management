import { api, type ApiData, type Paginated } from "@/lib/api"
import type { Contract, ContractServiceInput, ContractsQueryParams } from "@/lib/types/contracts"

export async function getContracts(params: ContractsQueryParams = {}): Promise<Paginated<Contract>> {
  const res = await api.get<Paginated<Contract>>("/contracts", {
    params: { ...params, q: params.q?.trim() || undefined },
  })
  return res.data
}

export async function getContract(contractId: string): Promise<Contract> {
  const res = await api.get<ApiData<Contract>>(`/contracts/${contractId}`)
  return res.data.data
}

// Hợp đồng của người thuê đang đăng nhập
export async function getMyContract(): Promise<Contract> {
  const res = await api.get<ApiData<Contract>>("/me/contract")
  return res.data.data
}

// Danh sách mới thay danh sách cũ từ kỳ fromPeriod; kỳ đã phát hành không đổi
export async function updateContractServices(
  contractId: string,
  input: { services: ContractServiceInput[]; fromPeriod: string },
): Promise<Contract> {
  const res = await api.put<ApiData<Contract>>(`/contracts/${contractId}/services`, input)
  return res.data.data
}
