import { api, type Paginated } from "@/lib/api"

export type AppNotification = {
  id: string
  type:
    | "INVOICE_ISSUED"
    | "INVOICE_DUE_SOON"
    | "INVOICE_OVERDUE"
    | "REQUEST_PROCESSED"
    | "APPROVAL_REQUESTED"
    | "APPROVAL_DECIDED"
  title: string
  message: string
  relatedType:
    | "INVOICE"
    | "REQUEST"
    | "ADJUSTMENT"
    | "PAYMENT_CANCELLATION"
    | "REFUND_CANCELLATION"
    | "METER_REPLACEMENT"
    | null
  relatedId: string | null
  isRead: boolean
  createdAt: string
}

type NotificationPage = Paginated<AppNotification> & { meta: { unreadCount: number } }

export async function getNotifications(page: number, isRead?: boolean) {
  const result = await api.get<NotificationPage>("/notifications", {
    params: { page, pageSize: 10, isRead },
  })
  return result.data
}

export async function markNotificationsRead(id?: string) {
  await api.post(id ? `/notifications/${id}/read` : "/notifications/read-all")
}
