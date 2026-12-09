import type { DataSource } from 'typeorm';
import { NotificationType } from 'src/notifications/enums/notification-type.enum';
import { NotificationsService } from 'src/notifications/notifications.service';

describe('US-32: thông báo trong ứng dụng', () => {
  function setup() {
    const read = jest.fn();
    const update = jest.fn().mockResolvedValue(undefined);
    const service = new NotificationsService({ manager: { query: read }, query: update } as unknown as DataSource);
    return { service, read, update };
  }

  it('lọc trang theo người dùng và trả tổng chưa đọc riêng', async () => {
    const { service, read } = setup();
    read.mockResolvedValueOnce([{
      id: 'notification-1',
      type: NotificationType.INVOICE_ISSUED,
      title: 'Hóa đơn mới',
      message: 'Có hóa đơn mới',
      related_type: 'INVOICE',
      related_id: 'invoice-1',
      is_read: false,
      created_at: new Date('2026-12-07T03:00:00Z'),
      total: 5,
    }]).mockResolvedValueOnce([{ count: 5 }]);

    await expect(service.findMine('tenant-1', { isRead: false, page: 3, pageSize: 2 })).resolves.toEqual({
      data: [{
        id: 'notification-1', type: NotificationType.INVOICE_ISSUED, title: 'Hóa đơn mới', message: 'Có hóa đơn mới',
        relatedType: 'INVOICE', relatedId: 'invoice-1', isRead: false, createdAt: '2026-12-07T10:00:00.000+07:00',
      }],
      meta: { page: 3, pageSize: 2, totalItems: 5, totalPages: 3, unreadCount: 5 },
    });
    expect(read).toHaveBeenNthCalledWith(1, expect.any(String), ['tenant-1', false, 2, 4]);
    expect(read).toHaveBeenNthCalledWith(2, expect.any(String), ['tenant-1']);
  });

  it('trả dữ liệu rỗng và số chưa đọc bằng 0 khi chưa có thông báo', async () => {
    const { service, read } = setup();
    read.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 0 }]);
    await expect(service.findMine('tenant-1', { page: 1, pageSize: 10 })).resolves.toEqual({
      data: [], meta: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0, unreadCount: 0 },
    });
  });

  it('không cập nhật khi không tìm thấy thông báo của người gọi', async () => {
    const { service, read, update } = setup();
    read.mockResolvedValueOnce([]);
    await expect(service.markRead('tenant-1', 'notification-2')).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(read).toHaveBeenCalledWith(expect.stringContaining('user_id = $2'), ['notification-2', 'tenant-1']);
    expect(update).not.toHaveBeenCalled();
  });

  it('đánh dấu một mục và giữ thời điểm đọc đầu tiên khi gọi lại', async () => {
    const { service, read, update } = setup();
    read.mockResolvedValue([{ found: 1 }]);
    await service.markRead('tenant-1', 'notification-1');
    await service.markRead('tenant-1', 'notification-1');
    expect(update).toHaveBeenCalledTimes(2);
    for (const [sql, params] of update.mock.calls) {
      expect(sql).toContain('read_at = coalesce(read_at, now())');
      expect(params).toEqual(['notification-1', 'tenant-1']);
    }
  });

  it('đánh dấu tất cả chỉ trên thông báo chưa đọc của người gọi', async () => {
    const { service, update } = setup();
    await service.markAllRead('tenant-1');
    expect(update).toHaveBeenCalledWith(expect.stringContaining('where user_id = $1 and not is_read'), ['tenant-1']);
  });
});
