"use client"

import { CancellationRequestsTable, useCancellationFilter } from "@/components/approvals/cancellation-requests-table"
import { RefundCancellationDecisionDialog } from "@/components/refunds/refund-cancellation-decision-dialog"
import { useRefundCancellationRequests, useWithdrawRefundCancellation } from "@/hooks/use-refunds"
import type { User } from "@/lib/types/auth"
import { REFUND_METHOD_LABELS } from "@/lib/types/billing"

/** Yêu cầu hủy phiếu hoàn tiền. */
export function RefundCancellationRequestsPanel({
  user,
  onOpenRefund,
}: {
  user: User
  onOpenRefund: (refundId: string) => void
}) {
  const filter = useCancellationFilter()
  const query = useRefundCancellationRequests(filter.params)
  const withdrawMutation = useWithdrawRefundCancellation()
  filter.leaveEmptyPage(query)

  return (
    <CancellationRequestsTable
      user={user}
      filter={filter}
      query={query}
      withdrawMutation={withdrawMutation}
      documentOf={(request) => ({
        number: request.refundNumber,
        name: `phiếu hoàn ${request.refundNumber}`,
        openLabel: `Xem phiếu hoàn ${request.refundNumber}`,
        detail: REFUND_METHOD_LABELS[request.method] ?? request.method,
        onOpen: () => onOpenRefund(request.refundId),
      })}
      documentHeader="Phiếu hoàn / Hóa đơn"
      emptyHint="Kế toán gửi yêu cầu hủy từ hộp chi tiết của phiếu hoàn lập sai."
      withdrawDescription="Yêu cầu chuyển sang Đã rút, phiếu hoàn trở lại Hợp lệ và vẫn được tính vào số đã hoàn. Muốn hủy lại thì gửi yêu cầu mới."
      DecisionDialog={RefundCancellationDecisionDialog}
    />
  )
}
