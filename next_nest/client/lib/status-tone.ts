/**
 * Kiểu nhãn trạng thái dùng chung, màu lấy từ token --status-* trong globals.css.
 * Nhãn luôn có chữ đi kèm, màu không phải cách duy nhất để biết trạng thái.
 */
export const STATUS_TONE = {
  success: "border-status-success/30 bg-status-success/10 text-status-success",
  warning: "border-status-warning/30 bg-status-warning/10 text-status-warning",
  danger: "border-status-danger/30 bg-status-danger/10 text-status-danger",
  info: "border-status-info/30 bg-status-info/10 text-status-info",
  neutral: "border-border bg-muted text-muted-foreground",
} as const

export type StatusTone = keyof typeof STATUS_TONE
