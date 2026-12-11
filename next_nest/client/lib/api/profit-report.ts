import { api, type ApiData } from "@/lib/api"
import type { ProfitReportQuery, ProfitReportRow } from "@/lib/types/profit-report"

/** Lấy báo cáo thu, chi, lợi nhuận theo tháng (`OWNER`). */
export async function getProfitReport(params: ProfitReportQuery): Promise<ProfitReportRow[]> {
  const res = await api.get<ApiData<ProfitReportRow[]>>("/reports/profit", { params })
  return res.data.data
}
