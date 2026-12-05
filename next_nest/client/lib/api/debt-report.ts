import { api, type Paginated } from "@/lib/api"
import type { DebtReportQuery, DebtRow, DebtTotals } from "@/lib/types/debt-report"

export type DebtReportPage = Paginated<DebtRow> & { meta: Paginated<DebtRow>["meta"] & { totals?: DebtTotals } }

/** RPT-01: Công nợ theo phòng (`ACCOUNTANT`, `OWNER`). */
export async function getDebtReport(params: DebtReportQuery = {}): Promise<DebtReportPage> {
  const res = await api.get<DebtReportPage>("/reports/debts", {
    params: { ...params, q: params.q?.trim() || undefined, overdueOnly: params.overdueOnly || undefined },
  })
  return res.data
}

/** RPT-05: Xuất công nợ ra Excel, cùng bộ lọc và thứ tự với màn hình (không phân trang). */
export async function exportDebtReport(params: Pick<DebtReportQuery, "q" | "overdueOnly" | "sort">) {
  const res = await api.get<Blob>("/reports/debts/export", {
    params: { sort: params.sort, q: params.q?.trim() || undefined, overdueOnly: params.overdueOnly || undefined },
    responseType: "blob",
  })
  const disposition = String(res.headers["content-disposition"] ?? "")
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? "bao-cao-cong-no.xlsx"
  return { blob: res.data, filename }
}
