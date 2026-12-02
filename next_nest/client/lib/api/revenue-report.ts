import { api, type ApiData } from "@/lib/api"
import type { RevenueReportQuery, RevenueReportRow } from "@/lib/types/revenue-report"

/** RPT-02: Lấy báo cáo doanh thu theo tháng (`OWNER`). */
export async function getRevenueReport(params: RevenueReportQuery): Promise<RevenueReportRow[]> {
  const res = await api.get<ApiData<RevenueReportRow[]>>("/reports/revenue", { params })
  return res.data.data
}
