import { api, type ApiData } from "@/lib/api"
import type { GlobalSearchQuery, GlobalSearchResult } from "@/lib/types/search"

/** SRCH-01: Tìm kiếm không dấu trên phòng, người ở và hóa đơn (MANAGER / ACCOUNTANT). */
export async function globalSearch(query: GlobalSearchQuery): Promise<GlobalSearchResult> {
  const params: Record<string, string> = {
    q: query.q.trim(),
  }
  if (query.types?.length) {
    params.types = query.types.join(",")
  }
  const res = await api.get<ApiData<GlobalSearchResult>>("/search", { params })
  return res.data.data
}
