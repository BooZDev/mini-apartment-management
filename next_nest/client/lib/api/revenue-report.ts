import { api, type ApiData } from "@/lib/api"
import type { RevenueReportQuery, RevenueReportRow } from "@/lib/types/revenue-report"

/** RPT-02: Lấy báo cáo doanh thu theo tháng (`OWNER`). */
export async function getRevenueReport(params: RevenueReportQuery): Promise<RevenueReportRow[]> {
  const res = await api.get<ApiData<RevenueReportRow[]>>("/reports/revenue", { params })
  return res.data.data
}

/** RPT-05: Xuất báo cáo doanh thu ra Excel theo khoảng tháng đang xem (`OWNER`). */
export async function exportRevenueReport(params: RevenueReportQuery): Promise<void> {
  const res = await api.get<Blob>("/reports/revenue/export", {
    params: { fromMonth: params.fromMonth, toMonth: params.toMonth },
    responseType: "blob",
  })
  const disposition = String(res.headers["content-disposition"] ?? "")
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? "bao-cao-revenue.xlsx"

  const url = URL.createObjectURL(res.data)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
