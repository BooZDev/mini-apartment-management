"use client"

import { CalendarRange, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import * as React from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { todayIsoDate } from "@/lib/format"

type MonthInputProps = {
  id?: string
  /** Có `name` thì kèm ô ẩn mang `YYYY-MM` để form đọc bằng FormData. */
  name?: string
  /** `YYYY-MM`, rỗng khi chưa chọn. Có `value` thì ô do nơi dùng điều khiển. */
  value?: string
  defaultValue?: string
  onValueChange?: (month: string) => void
  disabled?: boolean
  className?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

/** `YYYY-MM` thành `Tháng MM/YYYY`. */
function monthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  return match ? `Tháng ${match[2]}/${match[1]}` : month
}

/**
 * Ô chọn tháng: bấm mở bảng 12 tháng của một năm, bấm vào năm để chọn năm khác.
 * Hiện "Tháng MM/YYYY" giống nhau trên mọi trình duyệt (ô tháng gốc hiện theo ngôn ngữ của trình duyệt).
 */
function MonthInput({
  id,
  name,
  value,
  defaultValue = "",
  onValueChange,
  disabled,
  className,
  "aria-label": ariaLabel,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: MonthInputProps) {
  const controlled = value !== undefined
  const [innerValue, setInnerValue] = React.useState(defaultValue)
  const current = controlled ? value : innerValue

  const [open, setOpen] = React.useState(false)
  const [view, setView] = React.useState<"months" | "years">("months")
  const [displayYear, setDisplayYear] = React.useState(() => Number((current || todayIsoDate()).slice(0, 4)))
  const [yearStart, setYearStart] = React.useState(displayYear - 5)

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      const year = Number((current || todayIsoDate()).slice(0, 4))
      setDisplayYear(year)
      setYearStart(year - 5)
      setView("months")
    }
  }

  function chooseYear(year: number) {
    setDisplayYear(year)
    setView("months")
  }

  function chooseMonth(month: number) {
    const next = `${displayYear}-${String(month).padStart(2, "0")}`
    if (!controlled) setInnerValue(next)
    onValueChange?.(next)
    setOpen(false)
  }

  return (
    <>
      {name && <input type="hidden" name={name} value={current} />}
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={ariaLabel ? `${ariaLabel}: ${current ? monthLabel(current) : "chưa chọn"}` : undefined}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={cn("h-8 w-full justify-between font-normal tabular-nums", !current && "text-muted-foreground", className)}
          >
            {current ? monthLabel(current) : "Chọn tháng"}
            <CalendarRange className="size-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={view === "months" ? "Năm trước" : "Những năm trước"}
              onClick={() => {
                if (view === "months") setDisplayYear((year) => year - 1)
                else setYearStart((year) => year - 12)
              }}
            >
              <ChevronLeft />
            </Button>
            {view === "months" ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setView("years")} aria-label={`Năm ${displayYear}, bấm để chọn năm khác`}>
                {displayYear}
                <ChevronDown className="ml-1 size-4" />
              </Button>
            ) : (
              <span className="text-sm font-medium tabular-nums">
                {yearStart} đến {yearStart + 11}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={view === "months" ? "Năm sau" : "Những năm sau"}
              onClick={() => {
                if (view === "months") setDisplayYear((year) => year + 1)
                else setYearStart((year) => year + 12)
              }}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {view === "months"
              ? Array.from({ length: 12 }, (_, index) => {
                  const month = index + 1
                  const monthValue = `${displayYear}-${String(month).padStart(2, "0")}`
                  return (
                    <Button
                      key={month}
                      type="button"
                      variant={current === monthValue ? "default" : "ghost"}
                      aria-pressed={current === monthValue}
                      className="h-9"
                      onClick={() => chooseMonth(month)}
                    >
                      Tháng {month}
                    </Button>
                  )
                })
              : Array.from({ length: 12 }, (_, index) => {
                  const year = yearStart + index
                  return (
                    <Button
                      key={year}
                      type="button"
                      variant={displayYear === year ? "default" : "ghost"}
                      aria-pressed={displayYear === year}
                      className="h-9 tabular-nums"
                      onClick={() => chooseYear(year)}
                    >
                      {year}
                    </Button>
                  )
                })}
          </div>
        </PopoverContent>
      </Popover>
    </>
  )
}

export { MonthInput }
