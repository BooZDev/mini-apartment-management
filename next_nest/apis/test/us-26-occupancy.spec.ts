import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { DataSource } from 'typeorm';
import { OccupancyQueryDto } from 'src/reports/dto/report.dto';
import { ReportsService } from 'src/reports/reports.service';

describe('US-26: báo cáo lấp đầy', () => {
  const today = '2026-12-07';

  beforeEach(() => {
    // UTC vẫn là 06/12, nhưng báo cáo dùng ngày Việt Nam.
    jest.useFakeTimers({ now: new Date('2026-12-06T18:00:00Z') });
  });
  afterEach(() => jest.useRealTimers());

  function setup(counts: object[], expiring: object[] = []) {
    const query = jest.fn().mockResolvedValueOnce(counts).mockResolvedValueOnce(expiring);
    const service = new ReportsService({ manager: { query } } as unknown as DataSource);
    return { query, service };
  }

  it('loại phòng bảo trì khỏi mẫu số và trả đúng hợp đồng hết hạn', async () => {
    const { query, service } = setup(
      [{ total: 4, occupied: 2, maintenance: 1, occupants: 5 }],
      [{ contract_id: 'c1', room_code: 'P101', primary_tenant_name: 'An', end_date: '2027-01-06' }],
    );
    await expect(service.occupancy(new OccupancyQueryDto())).resolves.toEqual({
      totalRooms: 4, occupiedRooms: 2, vacantRooms: 1, maintenanceRooms: 1, occupancyRate: 0.6667, occupantCount: 5,
      expiringContracts: [{ contractId: 'c1', roomCode: 'P101', primaryTenantName: 'An', endDate: '2027-01-06' }],
    });
    expect(query).toHaveBeenNthCalledWith(1, expect.any(String), [today]);
    expect(query).toHaveBeenNthCalledWith(2, expect.any(String), [today, '2027-01-06']);
  });

  it.each([0, 4])('trả 0%% tỷ lệ và 0 phòng trống khi mọi phòng bảo trì (%i phòng)', async (total) => {
    const { service, query } = setup([{ total, occupied: 0, maintenance: total, occupants: 0 }]);
    await expect(service.occupancy({ expiringWithinDays: 0 })).resolves.toMatchObject({
      totalRooms: total, vacantRooms: 0, occupancyRate: 0, occupantCount: 0, expiringContracts: [],
    });
    expect(query).toHaveBeenNthCalledWith(2, expect.any(String), [today, today]);
  });

  it.each(['-1', '366', '2.5'])('từ chối khoảng ngày %s', (days) => {
    const dto = plainToInstance(OccupancyQueryDto, { expiringWithinDays: days });
    expect(validateSync(dto)).toEqual([expect.objectContaining({ property: 'expiringWithinDays' })]);
  });

  it.each(['0', '365'])('chấp nhận biên %s ngày', (days) => {
    const dto = plainToInstance(OccupancyQueryDto, { expiringWithinDays: days });
    expect(dto.expiringWithinDays).toBe(Number(days));
    expect(validateSync(dto)).toEqual([]);
  });
});
