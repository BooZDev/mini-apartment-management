import { api } from "@/lib/api"

/** Loại báo cáo API cho xuất Excel (`ReportType` của RPT-05). */
export type ExportableReport = "debts" | "revenue" | "profit" | "occupancy"

/**
 * RPT-05: tải báo cáo dạng Excel (`GET /reports/{reportType}/export`) theo đúng tham số đang xem.
 * Tên file lấy từ header `Content-Disposition` do API đặt.
 */
export async function downloadReportExcel(
  reportType: ExportableReport,
  params: Record<string, string | number | undefined>,
): Promise<void> {
  const res = await api.get<Blob>(`/reports/${reportType}/export`, { params, responseType: "blob" })
  const disposition = String(res.headers["content-disposition"] ?? "")
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? `bao-cao-${reportType}.xlsx`

  const url = URL.createObjectURL(res.data)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
