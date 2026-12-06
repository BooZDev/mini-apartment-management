import { api, type ApiData } from "@/lib/api"
import type { InvoiceLine } from "@/lib/types/billing"
import type { Contract, MeterReading } from "@/lib/types/contracts"

export type RenewContractInput = {
  newEndDate: string
  signedOn: string
  addendumNumber?: string
  newMonthlyRent?: number
  newRentCycleMonths?: number
  note?: string
}

export type SettlementInput = {
  endedOn: string
  dueDate?: string
  finalReadings?: MeterReading[]
  extraCharges: { description: string; amount: number }[]
  applyDeposit: boolean
}

type Deposit = { amount: number; applied: number; refund: number }

export type SettlementPreview = {
  uncoveredFrom: string | null
  uncoveredTo: string | null
  lines: InvoiceLine[]
  subtotal: number
  roundingAmount: number
  totalAmount: number
  otherOutstanding: number
  unusedPrepaidRent: { from: string; to: string; amount: number } | null
  deposit: Deposit
  remainingDebt: number
}

export async function renewContract(id: string, input: RenewContractInput) {
  const { data } = await api.post<ApiData<Contract>>(`/contracts/${id}/renew`, input)
  return data.data
}

export async function previewSettlement(id: string, input: SettlementInput) {
  const { data } = await api.post<ApiData<SettlementPreview>>(`/contracts/${id}/settlement-preview`, input)
  return data.data
}

export async function endContract(id: string, input: SettlementInput & { endNote?: string }, key: string) {
  const { data } = await api.post<ApiData<{ contract: Contract; deposit: Deposit }>>(
    `/contracts/${id}/end`, input, { headers: { "Idempotency-Key": key } },
  )
  return data.data
}
