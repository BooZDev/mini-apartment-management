import type { EntityManager } from 'typeorm';
import type { RequestContext } from 'src/common/decorators/request-context.decorator';
import { notifyDecision } from '../approval-notification';
import { NotificationType } from '../enums/notification-type.enum';
import type { NotificationsService } from '../notifications.service';

describe('Báo kết quả duyệt cho người gửi phiếu', () => {
  const manager = {} as EntityManager;
  const ctx = { user: { id: 'approver', fullName: 'Quản lý' } } as RequestContext;
  const decision = {
    requesterId: 'requester',
    subject: 'Yêu cầu hủy phiếu thu BL-202612-001',
    approved: true,
    note: null,
    relatedType: 'PAYMENT_CANCELLATION' as const,
    relatedId: 'request-1',
  };
  const setup = () => {
    const create = jest.fn().mockResolvedValue(undefined);
    return { create, service: { create } as unknown as NotificationsService };
  };

  it('duyệt kèm ghi chú', async () => {
    const { create, service } = setup();
    await notifyDecision(service, manager, ctx, { ...decision, note: 'Đã đối chiếu' });
    expect(create).toHaveBeenCalledWith(manager, {
      userId: 'requester',
      type: NotificationType.APPROVAL_DECIDED,
      title: 'Yêu cầu hủy phiếu thu BL-202612-001 đã được duyệt',
      message: 'Quản lý đã duyệt, ghi chú: Đã đối chiếu.',
      relatedType: 'PAYMENT_CANCELLATION',
      relatedId: 'request-1',
    });
  });

  it('từ chối kèm lý do', async () => {
    const { create, service } = setup();
    await notifyDecision(service, manager, ctx, { ...decision, approved: false, note: 'Sai phiếu' });
    expect(create).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        title: 'Yêu cầu hủy phiếu thu BL-202612-001 bị từ chối',
        message: 'Quản lý từ chối, lý do: Sai phiếu.',
      }),
    );
  });

  it('người xử lý chính là người gửi thì không tự báo cho mình', async () => {
    const { create, service } = setup();
    await notifyDecision(service, manager, ctx, { ...decision, requesterId: 'approver' });
    expect(create).not.toHaveBeenCalled();
  });
});
