import { api, type ApiData } from "@/lib/api"

export type ExpiringContract = {
  contractId: string
  roomCode: string
  primaryTenantName: string
  endDate: string
}

export type OccupancyReport = {
  totalRooms: number
  occupiedRooms: number
  vacantRooms: number
  maintenanceRooms: number
  occupancyRate: number
  occupantCount: number
  expiringContracts: ExpiringContract[]
}

export async function getOccupancyReport(expiringWithinDays: number) {
  const { data } = await api.get<ApiData<OccupancyReport>>("/reports/occupancy", {
    params: { expiringWithinDays },
  })
  return data.data
}
