import { Role } from 'src/auth/enums/role.enum';
import { NotificationType } from './enums/notification-type.enum';

/** Quản lý hoặc Chủ nhà duyệt phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn. */
export const APPROVER_ROLES: Role[] = [Role.MANAGER, Role.OWNER];

/** Nội dung báo người gửi kết quả duyệt, từ chối. */
export function decisionNotification(subject: string, approved: boolean, deciderName: string, note: string | null) {
  return {
    type: NotificationType.APPROVAL_DECIDED,
    title: `${subject} ${approved ? 'đã được duyệt' : 'bị từ chối'}`,
    message: approved
      ? `${deciderName} đã duyệt${note ? `, ghi chú: ${note}` : ''}.`
      : `${deciderName} từ chối, lý do: ${note ?? ''}.`,
  };
}
