"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Paginated } from "@/lib/api"

const PAGE_SIZES = [10, 20, 50]

type PageNavProps = {
  page: number
  onPageChange: (page: number) => void
}

type PageSizeProps = {
  pageSize: number
  onPageSizeChange: (pageSize: number) => void
}

/** Nút lùi, tiến một trang; `children` nằm giữa hai nút. */
function PageButtons({
  page,
  totalPages,
  onPageChange,
  size = "icon",
  children,
}: PageNavProps & { totalPages: number; size?: "icon" | "icon-sm"; children?: ReactNode }) {
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Trang trước"
      >
        <ChevronLeft className="size-4" />
      </Button>
      {children}
      <Button
        type="button"
        variant="outline"
        size={size}
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Trang sau"
      >
        <ChevronRight className="size-4" />
      </Button>
    </>
  )
}

/** Chọn số dòng mỗi trang; đổi xong thì về trang đầu. */
function PageSizeSelect({
  pageSize,
  onPageSizeChange,
  onPageChange,
  label,
  suffix = "",
  sizes = PAGE_SIZES,
  ...trigger
}: PageSizeProps & { label: string; suffix?: string; sizes?: number[] } & Pick<PageNavProps, "onPageChange"> &
  Pick<ComponentProps<typeof SelectTrigger>, "size" | "className">) {
  return (
    <Select
      value={String(pageSize)}
      onValueChange={(value) => {
        onPageSizeChange(Number(value))
        onPageChange(1)
      }}
    >
      <SelectTrigger aria-label={label} {...trigger}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {sizes.map((size) => (
          <SelectItem key={size} value={String(size)}>
            {size}
            {suffix}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Chân bảng ghi tổng số dòng và số trang; không có dòng nào thì ẩn. */
function TablePagination({
  meta,
  unit,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PageNavProps & PageSizeProps & { meta: Paginated<unknown>["meta"] | undefined; unit: string }) {
  if (!meta || meta.totalItems === 0) return null

  return (
    <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <div>
        Tổng <strong className="text-foreground">{meta.totalItems}</strong> {unit} · Trang{" "}
        <strong className="text-foreground">{meta.page}</strong> / {Math.max(1, meta.totalPages)}
      </div>
      <div className="flex items-center gap-2">
        <PageSizeSelect
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          onPageChange={onPageChange}
          label={`Số ${unit} mỗi trang`}
          suffix=" / trang"
          className="h-8 w-27.5 text-xs"
        />
        <PageButtons page={page} totalPages={meta.totalPages} onPageChange={onPageChange} />
      </div>
    </div>
  )
}

/** Chân bảng ghi khoảng dòng đang xem trong tổng số. */
function RangePagination({
  unit,
  totalItems,
  totalPages,
  sizes,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: PageNavProps & PageSizeProps & { unit: string; totalItems: number; totalPages: number; sizes?: number[] }) {
  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, totalItems)

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t bg-muted/30 px-5 py-3 text-xs text-muted-foreground sm:flex-row">
      <div className="flex items-center gap-3">
        <span>
          Hiển thị{" "}
          <strong>
            {first}-{last}
          </strong>{" "}
          trong tổng số <strong>{totalItems}</strong> {unit}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Mỗi trang:</span>
          <PageSizeSelect
            pageSize={pageSize}
            onPageSizeChange={onPageSizeChange}
            onPageChange={onPageChange}
            label={`Số ${unit} mỗi trang`}
            sizes={sizes}
            size="sm"
            className="h-7 w-16 bg-card"
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span>
          Trang <strong>{page}</strong> / {totalPages}
        </span>
        <PageButtons page={page} totalPages={totalPages} onPageChange={onPageChange} size="icon-sm" />
      </div>
    </div>
  )
}

export { PageButtons, PageSizeSelect, RangePagination, TablePagination }
