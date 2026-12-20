export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  // Gửi lại cùng khóa và cùng nội dung thì người nhận không có thư thứ hai
  idempotencyKey: string;
}

// sent: dịch vụ đã nhận thư. retry: lỗi tạm thời, lượt sau gửi lại.
// failed: thư này không gửi được, thôi gửi. halt: lỗi khóa API hoặc hạn mức, dừng cả lượt và giữ thư chờ.
export type SendOutcome =
  | { outcome: 'sent'; id: string }
  | { outcome: 'retry' | 'failed' | 'halt'; error: string };

/** Dịch vụ gửi email. Lớp thật được gắn ở SchedulerModule, đổi nhà cung cấp thì không sửa nơi gọi. */
export abstract class EmailSender {
  abstract send(email: OutgoingEmail): Promise<SendOutcome>;
}
