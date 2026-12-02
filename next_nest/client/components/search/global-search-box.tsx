"use client"

import { Building2, FileText, Phone, Search, Users, X } from "lucide-react"
import Link from "next/link"
import { useMemo, useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useGlobalSearch } from "@/hooks/use-global-search"
import { errorMessage } from "@/lib/api"
import type { SearchType } from "@/lib/types/search"
import { normalizeVietnamese } from "@/lib/vietnamese"

const TYPE_OPTIONS: { value: "ALL" | SearchType; label: string }[] = [
  { value: "ALL", label: "Tất cả" },
  { value: "rooms", label: "Phòng" },
  { value: "occupants", label: "Người ở" },
  { value: "invoices", label: "Hóa đơn" },
]

const ROOM_STATUS_LABELS: Record<string, { label: string; className: string }> = {
  OCCUPIED: {
    label: "Đang thuê",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  VACANT: {
    label: "Trống",
    className: "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300",
  },
  MAINTENANCE: {
    label: "Bảo trì",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
}

const INVOICE_STATUS_LABELS: Record<string, string> = {
  PAID: "Đã thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  UNPAID: "Chờ thanh toán",
  OVERDUE: "Quá hạn",
  OVERPAID: "Nộp dư",
}

export function GlobalSearchBox({ isManager }: { isManager: boolean }) {
  const [input, setInput] = useState("")
  const [selectedType, setSelectedType] = useState<"ALL" | SearchType>("ALL")

  const types = useMemo<SearchType[] | undefined>(
    () => (selectedType === "ALL" ? undefined : [selectedType]),
    [selectedType],
  )

  const { debouncedQuery, data, isFetching, error } = useGlobalSearch(input, types)
  const trimmedInput = input.trim()
  const normalizedPreview = normalizeVietnamese(trimmedInput)

  const rooms = data?.rooms ?? []
  const occupants = data?.occupants ?? []
  const invoices = data?.invoices ?? []
  const totalResults = rooms.length + occupants.length + invoices.length
  const hasSearched = debouncedQuery.length >= 2 && !isFetching && !error && data !== undefined

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tìm kiếm chung</h1>
        <p className="text-sm text-muted-foreground">
          Hỗ trợ tìm kiếm tiếng Việt không dấu hoặc có dấu trên phòng, người ở và hóa đơn (tối đa 10 kết quả/nhóm).
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Ô tìm kiếm không dấu</CardTitle>
          <CardDescription>
            {isManager
              ? "Ví dụ: nguyen van a, P101, HD-202610 hoặc số điện thoại người ở."
              : "Ví dụ: nguyen van a, P101, HD-202610 (vai trò Kế toán không tìm kiếm theo SĐT)."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập từ khóa không dấu hoặc có dấu (ít nhất 2 ký tự)..."
              className="pr-9 pl-9"
              aria-label="Tìm kiếm tiếng Việt không dấu"
            />
            {input && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
                onClick={() => setInput("")}
                aria-label="Xóa từ khóa"
              >
                <X className="size-4" />
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {TYPE_OPTIONS.map((opt) => (
                <Button
                  key={opt.value}
                  type="button"
                  size="sm"
                  variant={selectedType === opt.value ? "default" : "outline"}
                  onClick={() => setSelectedType(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>

            {trimmedInput.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Chuẩn hóa không dấu: <code className="rounded bg-muted px-1.5 py-0.5">{normalizedPreview}</code>
              </span>
            )}
          </div>

          {trimmedInput.length === 1 && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Vui lòng nhập ít nhất 2 ký tự để thực hiện tìm kiếm.
            </p>
          )}
        </CardContent>
      </Card>

      {isFetching && (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Spinner className="size-5 text-primary" />
          <span>Đang tìm kiếm...</span>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage(error, "Không thể thực hiện tìm kiếm")}</AlertDescription>
        </Alert>
      )}

      {hasSearched && totalResults === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Search className="size-9 text-muted-foreground/60" />
            <p className="text-base font-medium">Không tìm thấy kết quả phù hợp</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Không có phòng, người ở hoặc hóa đơn nào khớp với từ khóa &ldquo;{debouncedQuery}&rdquo;.
            </p>
          </CardContent>
        </Card>
      )}

      {hasSearched && totalResults > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Nhóm Phòng */}
          {data?.rooms !== undefined && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Building2 className="size-4 text-primary" />
                    Phòng
                  </CardTitle>
                  <Badge variant="secondary">{rooms.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {rooms.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Không có phòng phù hợp.</p>
                ) : (
                  <ul className="space-y-2">
                    {rooms.map((room) => {
                      const statusMeta = ROOM_STATUS_LABELS[room.status] ?? ROOM_STATUS_LABELS.VACANT
                      return (
                        <li key={room.id}>
                          <Link
                            href={`/rooms/${room.id}`}
                            className="flex items-center justify-between rounded-lg border p-2.5 text-sm transition-colors hover:bg-muted/50"
                          >
                            <span className="font-medium">Phòng {room.code}</span>
                            <Badge variant="outline" className={statusMeta.className}>
                              {statusMeta.label}
                            </Badge>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {/* Nhóm Người ở */}
          {data?.occupants !== undefined && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Users className="size-4 text-primary" />
                    Người ở
                  </CardTitle>
                  <Badge variant="secondary">{occupants.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {occupants.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Không có người ở phù hợp.</p>
                ) : (
                  <ul className="space-y-2">
                    {occupants.map((occ) => (
                      <li key={occ.id}>
                        <Link
                          href="/occupants"
                          className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm transition-colors hover:bg-muted/50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{occ.fullName}</p>
                            {isManager && occ.phone && (
                              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Phone className="size-3" />
                                {occ.phone}
                              </p>
                            )}
                          </div>
                          <Badge variant="outline">Phòng {occ.roomCode}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {/* Nhóm Hóa đơn */}
          {data?.invoices !== undefined && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileText className="size-4 text-primary" />
                    Hóa đơn
                  </CardTitle>
                  <Badge variant="secondary">{invoices.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {invoices.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Không có hóa đơn phù hợp.</p>
                ) : (
                  <ul className="space-y-2">
                    {invoices.map((inv) => (
                      <li key={inv.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{inv.code}</p>
                          <p className="text-xs text-muted-foreground">Phòng {inv.roomCode}</p>
                        </div>
                        <Badge variant="outline">{INVOICE_STATUS_LABELS[inv.status] ?? inv.status}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
