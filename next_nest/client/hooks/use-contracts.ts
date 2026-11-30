"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { getContract, getContracts, getMyContract } from "@/lib/api/contracts"
import type { ContractsQueryParams } from "@/lib/types/contracts"

// Cùng gốc "contracts" với form lập, sửa hợp đồng để làm mới cùng lúc
export const contractKeys = {
  all: ["contracts"] as const,
  list: (params: ContractsQueryParams) => ["contracts", "list", params] as const,
  detail: (contractId: string) => ["contracts", "detail", contractId] as const,
  mine: ["contracts", "mine"] as const,
}

export function useContracts(params: ContractsQueryParams, enabled = true) {
  return useQuery({
    queryKey: contractKeys.list(params),
    queryFn: () => getContracts(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useContract(contractId: string | null) {
  return useQuery({
    queryKey: contractKeys.detail(contractId ?? ""),
    queryFn: () => getContract(contractId!),
    enabled: Boolean(contractId),
  })
}

export function useMyContract(enabled = true) {
  return useQuery({
    queryKey: contractKeys.mine,
    queryFn: getMyContract,
    enabled,
  })
}
