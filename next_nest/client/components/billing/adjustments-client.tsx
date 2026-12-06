"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { AlertCircle, Check, FileDiff, Plus, X } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { AuthGate } from "@/components/auth/auth-gate"
import { DecisionDialog } from "@/components/billing/decision-dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  useAdjustments,
  useApproveAdjustment,
  useCreateAdjustment,
  useInvoicesForAdjustment,
  useRejectAdjustment,
} from "@/hooks/use-adjustments"
import { errorMessage } from "@/lib/api"
import { formatVnDateTime, formatVnd } from "@/lib/format"
import { hasAnyRole, type User } from "@/lib/types/auth"
import {
  adjustmentSchema,
  APPROVAL_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  type AdjustmentFormValues,
  type ApprovalStatus,
  type InvoiceAdjustmentItem,
} from "@/lib/types/adjustments"

function AdjustmentsBody({ user }: { user: User }) {
  const isAccountant = hasAnyRole(user.roles, ["ACCOUNTANT"])
  const canDecide = hasAnyRole(user.roles, ["MANAGER", "OWNER"])

  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "ALL">("ALL")
  const [createOpen, setCreateOpen] = useState(false)
  const [formServerError, setFormServerError] = useState<string | null>(null)
  const [rejectTarget, setRejectTarget] = useState<InvoiceAdjustmentItem | null>(null)

  const adjustmentsQuery = useAdjustments(
    statusFilter === "ALL" ? undefined : statusFilter,
    true,
  )
  const invoicesQuery = useInvoicesForAdjustment(isAccountant || createOpen)
  const createMutation = useCreateAdjustment()
  const approveMutation = useApproveAdjustment()
  const rejectMutation = useRejectAdjustment()

  const form = useForm<AdjustmentFormValues>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { invoiceId: "", amount: "", reason: "" },
  })

  const onCreateSubmit = async (values: AdjustmentFormValues) => {
    setFormServerError(null)
    try {
      await createMutation.mutateAsync({
        invoiceId: values.invoiceId,
        payload: { amount: Number(values.amount), reason: values.reason.trim() },
      })
      form.reset()
      setCreateOpen(false)
    } catch (err) {
      setFormServerError(errorMessage(err, "Không thể lập phiếu điều chỉnh"))
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Phiếu điều chỉnh hóa đơn</h1>
          <p className="text-sm text-muted-foreground">
            Lập và duyệt điều chỉnh cộng, trừ cho hóa đơn đã phát hành.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusFilter}
            onValueChange={(val) => setStatusFilter(val as ApprovalStatus | "ALL")}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
              <SelectItem value="PENDING">Chờ duyệt</SelectItem>
              <SelectItem value="APPROVED">Đã duyệt</SelectItem>
              <SelectItem value="REJECTED">Từ chối</SelectItem>
            </SelectContent>
          </Select>

          {isAccountant && (
            <Button
              onClick={() => {
                setFormServerError(null)
                form.reset()
                setCreateOpen(true)
              }}
            >
              <Plus className="mr-1.5 size-4" />
              Lập phiếu điều chỉnh
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileDiff className="size-4" />
            Danh sách phiếu điều chỉnh
          </CardTitle>
        </CardHeader>
        <CardContent>
          {adjustmentsQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !adjustmentsQuery.data || adjustmentsQuery.data.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileDiff />
                </EmptyMedia>
                <EmptyTitle>Chưa có phiếu điều chỉnh nào</EmptyTitle>
                <EmptyDescription>
                  Các phiếu điều chỉnh cộng/trừ hóa đơn sẽ hiển thị tại đây.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hóa đơn</TableHead>
                    <TableHead className="text-right">Số tiền</TableHead>
                    <TableHead>Lý do</TableHead>
                    <TableHead>Người lập</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Quyết định</TableHead>
                    {canDecide && <TableHead className="text-right">Thao tác</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adjustmentsQuery.data.map((adj) => {
                    const isSelf = adj.requestedBy.id === user.id
                    return (
                      <TableRow key={adj.id}>
                        <TableCell className="font-mono font-semibold">{adj.invoiceCode}</TableCell>
                        <TableCell
                          className={`text-right font-mono font-semibold ${
                            adj.amount < 0 ? "text-destructive" : ""
                          }`}
                        >
                          {adj.amount > 0 ? `+${formatVnd(adj.amount)}` : formatVnd(adj.amount)}
                        </TableCell>
                        <TableCell className="max-w-xs">{adj.reason}</TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{adj.requestedBy.fullName}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatVnDateTime(adj.requestedAt)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              adj.status === "APPROVED"
                                ? "default"
                                : adj.status === "REJECTED"
                                  ? "destructive"
                                  : "outline"
                            }
                          >
                            {APPROVAL_STATUS_LABELS[adj.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {adj.decidedBy ? (
                            <div>
                              <div className="font-medium text-foreground">
                                {adj.decidedBy.fullName}
                              </div>
                              {adj.decisionNote && <div>{adj.decisionNote}</div>}
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        {canDecide && (
                          <TableCell className="text-right">
                            {adj.status === "PENDING" ? (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  size="sm"
                                  disabled={isSelf || approveMutation.isPending}
                                  title={
                                    isSelf
                                      ? "Không thể tự duyệt phiếu do chính mình lập (D-16)"
                                      : "Duyệt phiếu điều chỉnh"
                                  }
                                  onClick={() =>
                                    approveMutation.mutate({ adjustmentId: adj.id })
                                  }
                                >
                                  <Check className="mr-1 size-3.5" />
                                  Duyệt
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={rejectMutation.isPending}
                                  onClick={() => setRejectTarget(adj)}
                                >
                                  <X className="mr-1 size-3.5" />
                                  Từ chối
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Đã xử lý</span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog lập phiếu điều chỉnh (ADJ-01) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Lập phiếu điều chỉnh</DialogTitle>
            <DialogDescription>
              Nhập số dương để cộng thêm, số âm để giảm trừ.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onCreateSubmit)} className="space-y-4" noValidate>
            {formServerError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertDescription className="text-xs">{formServerError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label>
                Hóa đơn đã phát hành <span className="text-destructive">*</span>
              </Label>
              <Select
                value={form.watch("invoiceId")}
                onValueChange={(val) => form.setValue("invoiceId", val, { shouldValidate: true })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn hóa đơn..." />
                </SelectTrigger>
                <SelectContent>
                  {(invoicesQuery.data ?? []).map((inv) => (
                    <SelectItem key={inv.id} value={inv.id}>
                      {inv.code} · {inv.roomCode} · Phải trả {formatVnd(inv.amountDue)} (
                      {INVOICE_STATUS_LABELS[inv.status] ?? inv.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.formState.errors.invoiceId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.invoiceId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-amount">
                Số tiền điều chỉnh (đồng) <span className="text-destructive">*</span>
              </Label>
              <Input
                id="adj-amount"
                className="font-mono"
                placeholder="VD: -200000 hoặc 150000"
                aria-invalid={Boolean(form.formState.errors.amount)}
                {...form.register("amount")}
              />
              {form.formState.errors.amount && (
                <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">
                Lý do điều chỉnh (5–500 ký tự) <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="adj-reason"
                rows={3}
                placeholder="VD: Ghi nhầm chỉ số điện thừa 50 số..."
                aria-invalid={Boolean(form.formState.errors.reason)}
                {...form.register("reason")}
              />
              {form.formState.errors.reason && (
                <p className="text-xs text-destructive">{form.formState.errors.reason.message}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={createMutation.isPending}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Đang gửi..." : "Gửi phiếu chờ duyệt"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog từ chối phiếu điều chỉnh (ADJ-04) */}
      <DecisionDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        title={`Từ chối phiếu điều chỉnh · ${rejectTarget?.invoiceCode ?? ""}`}
        description="Bắt buộc nhập lý do từ chối. Hóa đơn sẽ giữ nguyên số tiền hiện tại."
        label="Lý do từ chối"
        placeholder="VD: Số liệu công tơ đã chính xác..."
        confirmLabel="Xác nhận từ chối"
        confirmVariant="destructive"
        minLength={1}
        isPending={rejectMutation.isPending}
        onConfirm={async (note) => {
          if (!rejectTarget) return
          await rejectMutation.mutateAsync({ adjustmentId: rejectTarget.id, note })
          setRejectTarget(null)
        }}
      />
    </div>
  )
}

export function AdjustmentsClient() {
  return (
    <AuthGate
      breadcrumbs={[{ label: "Quản lý vận hành" }, { label: "Phiếu điều chỉnh" }]}
      allow={(u) => hasAnyRole(u.roles, ["ACCOUNTANT", "MANAGER", "OWNER"])}
    >
      {(user) => <AdjustmentsBody user={user} />}
    </AuthGate>
  )
}
