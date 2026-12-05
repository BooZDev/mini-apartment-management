"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Bell } from "lucide-react"
import Link from "next/link"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { errorMessage } from "@/lib/api"
import { getNotifications, markNotificationsRead, type AppNotification } from "@/lib/api/notifications"
import { formatVnDateTime } from "@/lib/format"
import type { User } from "@/lib/types/auth"

export function NotificationBell({ user }: { user: User }) {
  const queryClient = useQueryClient()
  const heading = useRef<HTMLHeadingElement>(null)
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const queryKey = ["notifications", user.id]
  const firstPage = useQuery({
    queryKey: [...queryKey, 1],
    queryFn: () => getNotifications(1),
    refetchInterval: 60_000,
  })
  const selectedPage = useQuery({
    queryKey: [...queryKey, "list", page, unreadOnly],
    queryFn: () => getNotifications(page, unreadOnly ? false : undefined),
    enabled: open && (page > 1 || unreadOnly),
  })
  const current = page === 1 && !unreadOnly ? firstPage : selectedPage
  const unread = firstPage.data?.meta.unreadCount ?? 0
  const markRead = useMutation({
    mutationFn: markNotificationsRead,
    onSuccess: () => {
      if (unreadOnly) setPage(1)
      return queryClient.invalidateQueries({ queryKey })
    },
    onError: (error) => toast.error(errorMessage(error, "Không cập nhật được thông báo")),
  })

  function closeOrOpen(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) {
      setPage(1)
      void firstPage.refetch()
    }
  }

  return (
    <Popover open={open} onOpenChange={closeOrOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon" className="relative"
          aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}>
          <Bell />
          {unread > 0 && (
            <span aria-hidden="true"
              className="absolute -right-1 -top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-semibold text-primary-foreground">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} className="w-[min(24rem,calc(100vw-2rem))] p-0" aria-label="Thông báo"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          heading.current?.focus()
        }}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
          <h2 ref={heading} tabIndex={-1} className="font-semibold outline-none">Thông báo</h2>
          <Button type="button" variant="ghost" size="sm" disabled={!unread || markRead.isPending}
            onClick={() => markRead.mutate(undefined)}>Đánh dấu tất cả đã đọc</Button>
        </div>
        <div className="flex gap-1 border-b px-3 py-1.5" role="group" aria-label="Lọc thông báo">
          <Button type="button" size="sm" variant={unreadOnly ? "ghost" : "secondary"}
            aria-pressed={!unreadOnly} onClick={() => { setUnreadOnly(false); setPage(1) }}>Tất cả</Button>
          <Button type="button" size="sm" variant={unreadOnly ? "secondary" : "ghost"}
            aria-pressed={unreadOnly} onClick={() => { setUnreadOnly(true); setPage(1) }}>Chưa đọc</Button>
        </div>
        {current.isPending ? (
          <div className="flex justify-center p-6"><Spinner aria-label="Đang tải thông báo" /></div>
        ) : current.isError ? (
          <div className="space-y-2 p-3">
            <p role="alert">{errorMessage(current.error, "Không tải được thông báo")}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void current.refetch()}>Thử lại</Button>
          </div>
        ) : current.data.data.length === 0 ? (
          <p className="p-3 text-muted-foreground">{unreadOnly ? "Không còn thông báo chưa đọc." : "Chưa có thông báo."}</p>
        ) : (
          <ul className="max-h-[min(60vh,28rem)] divide-y overflow-y-auto">
            {current.data.data.map((notification) => (
              <NotificationItem key={notification.id} item={notification}
                canViewInvoice={user.roles.includes("TENANT")}
                onOpenInvoice={() => {
                  if (!notification.isRead) markRead.mutate(notification.id)
                  setOpen(false)
                }}
                onRead={() => markRead.mutate(notification.id)} pending={markRead.isPending} />
            ))}
          </ul>
        )}
        {current.data && current.data.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t p-2">
            <Button type="button" variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</Button>
            <span>{page} / {current.data.meta.totalPages}</span>
            <Button type="button" variant="ghost" size="sm" disabled={page >= current.data.meta.totalPages}
              onClick={() => setPage(page + 1)}>Trang sau</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

function NotificationItem({ item, canViewInvoice, onOpenInvoice, onRead, pending }: {
  item: AppNotification
  canViewInvoice: boolean
  onOpenInvoice: () => void
  onRead: () => void
  pending: boolean
}) {
  const invoiceHref = canViewInvoice && item.relatedType === "INVOICE" && item.relatedId
    ? `/me/invoices/${encodeURIComponent(item.relatedId)}`
    : null

  return (
    <li className={item.isRead ? "p-3" : "bg-muted/60 p-3"}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{item.title}</p>
        {!item.isRead && <span className="shrink-0 text-xs text-muted-foreground">Chưa đọc</span>}
      </div>
      <p className="mt-1 break-words text-muted-foreground">{item.message}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <time className="mr-auto text-xs text-muted-foreground" dateTime={item.createdAt}>{formatVnDateTime(item.createdAt)}</time>
        {invoiceHref && (
          <Link className="text-primary underline" href={invoiceHref} onClick={onOpenInvoice}>Xem hóa đơn</Link>
        )}
        {!item.isRead && (
          <Button type="button" variant="ghost" size="xs" disabled={pending} onClick={onRead}>Đánh dấu đã đọc</Button>
        )}
      </div>
    </li>
  )
}
