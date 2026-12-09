import type { DataSource } from 'typeorm';
import { ReportsService } from 'src/reports/reports.service';

describe('US-25 ReportsService.profit', () => {
  const query = jest.fn();
  const service = new ReportsService({
    manager: { query },
  } as unknown as DataSource);

  beforeEach(() => jest.resetAllMocks());

  it('uses net collected revenue and allocates expenses by month and category', async () => {
    query
      .mockResolvedValueOnce([
        {
          month: '2026-10',
          total_collected: 9_000_000,
          refunded_amount: 1_000_000,
        },
        { month: '2026-11', total_collected: 0, refunded_amount: 0 },
        { month: '2026-12', total_collected: 0, refunded_amount: 0 },
      ])
      .mockResolvedValueOnce([
        { month: '2026-10', category_name: 'Maintenance', amount: 1_000_000 },
        { month: '2026-10', category_name: 'Cleaning', amount: 2_000_000 },
        { month: '2026-11', category_name: 'Maintenance', amount: 500_000 },
      ]);
    await expect(
      service.profit({ fromMonth: '2026-10', toMonth: '2026-12' }),
    ).resolves.toEqual([
      {
        month: '2026-10',
        revenue: 8_000_000,
        expenses: 3_000_000,
        profit: 5_000_000,
        expensesByCategory: [
          { categoryName: 'Maintenance', amount: 1_000_000 },
          { categoryName: 'Cleaning', amount: 2_000_000 },
        ],
      },
      {
        month: '2026-11',
        revenue: 0,
        expenses: 500_000,
        profit: -500_000,
        expensesByCategory: [{ categoryName: 'Maintenance', amount: 500_000 }],
      },
      {
        month: '2026-12',
        revenue: 0,
        expenses: 0,
        profit: 0,
        expensesByCategory: [],
      },
    ]);
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('e.spent_on'),
      ['2026-10-01', '2026-12-01'],
    );
  });

  it.each([
    ['2026-02', '2026-01'],
    ['2026-01', '2027-01'],
  ])(
    'rejects invalid range %s to %s before querying',
    async (fromMonth, toMonth) => {
      await expect(
        service.profit({ fromMonth, toMonth }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [
          expect.objectContaining({ field: 'toMonth', code: 'OUT_OF_RANGE' }),
        ],
      });
      expect(query).not.toHaveBeenCalled();
    },
  );
});
