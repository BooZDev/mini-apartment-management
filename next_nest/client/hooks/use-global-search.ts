"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { globalSearch } from "@/lib/api/search"
import type { SearchType } from "@/lib/types/search"

export const globalSearchKeys = {
  all: ["global-search"] as const,
  query: (q: string, types?: SearchType[]) => ["global-search", q, types?.join(",") ?? "all"] as const,
}

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}

/** Hook tìm kiếm chung (US-27), chỉ gọi API khi từ khóa sau trim đạt tối thiểu 2 ký tự. */
export function useGlobalSearch(rawQuery: string, types?: SearchType[], enabled = true) {
  const trimmed = useDebouncedValue(rawQuery.trim(), 250)
  const canQuery = enabled && trimmed.length >= 2 && trimmed.length <= 100

  return {
    debouncedQuery: trimmed,
    ...useQuery({
      queryKey: globalSearchKeys.query(trimmed, types),
      queryFn: () => globalSearch({ q: trimmed, types }),
      placeholderData: keepPreviousData,
      enabled: canQuery,
    }),
  }
}
