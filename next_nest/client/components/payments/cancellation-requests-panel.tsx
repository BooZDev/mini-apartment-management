"use client"

import { CancellationRequestsTable, useCancellationFilter } from "@/components/approvals/cancellation-requests-table"
import { useCancellationRequests, useWithdrawCancellationRequest } from "@/hooks/use-payments"
import type { User } from "@/lib/types/auth"
import { CancellationDecisionDialog } from "./cancellation-decision-dialog"

/** Yêu cầu hủy phiếu thu. */
export function CancellationRequestsPanel({
  user,
  onOpenPayment,
}: {
  user: User
  onOpenPayment: (paymentId: string) => void
}) {
  const filter = useCancellationFilter()
  const query = useCancellationRequests(filter.params)
  const withdrawMutation = useWithdrawCancellationRequest()
  filter.leaveEmptyPage(query)

  return (
    <CancellationRequestsTable
      user={user}
      filter={filter}
      query={query}
      withdrawMutation={withdrawMutation}
      documentOf={(request) => ({
        number: request.receiptNumber,
        name: request.receiptNumber,
        openLabel: `Xem phiếu thu ${request.receiptNumber}`,
        onOpen: () => onOpenPayment(request.paymentId),
      })}
      documentHeader="Biên lai / Hóa đơn"
      emptyHint="Kế toán gửi yêu cầu hủy từ hộp Chi tiết thanh toán của phiếu thu ghi sai."
      withdrawDescription="Yêu cầu chuyển sang Đã rút, phiếu thu trở lại Hợp lệ và vẫn được tính vào số đã trả. Muốn hủy lại thì gửi yêu cầu mới."
      DecisionDialog={CancellationDecisionDialog}
    />
  )
}
