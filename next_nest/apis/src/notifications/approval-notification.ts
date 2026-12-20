import { EntityManager } from 'typeorm';
import { Role } from 'src/auth/enums/role.enum';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { NotificationType } from './enums/notification-type.enum';
import type { ApprovalRelatedType, NotificationsService } from './notifications.service';

/** Quản lý hoặc Chủ nhà duyệt phiếu điều chỉnh, yêu cầu hủy thanh toán, yêu cầu hủy phiếu hoàn. */
export const APPROVER_ROLES: Role[] = [Role.MANAGER, Role.OWNER];

type Decision = {
  requesterId: string;
  subject: string;
  approved: boolean;
  note: string | null;
  relatedType: ApprovalRelatedType;
  relatedId: string;
};

/** Báo kết quả duyệt, từ chối cho người gửi; người xử lý chính là người gửi thì không báo. */
export async function notifyDecision(
  notificationsService: NotificationsService,
  manager: EntityManager,
  ctx: RequestContext,
  { requesterId, subject, approved, note, relatedType, relatedId }: Decision,
) {
  if (requesterId === ctx.user.id) return;
  const decider = ctx.user.fullName;
  await notificationsService.create(manager, {
    userId: requesterId,
    type: NotificationType.APPROVAL_DECIDED,
    title: `${subject} ${approved ? 'đã được duyệt' : 'bị từ chối'}`,
    message: approved ? `${decider} đã duyệt${note ? `, ghi chú: ${note}` : ''}.` : `${decider} từ chối, lý do: ${note ?? ''}.`,
    relatedType,
    relatedId,
  });
}
