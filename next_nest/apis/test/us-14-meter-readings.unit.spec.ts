import type { DataSource } from 'typeorm';
import type { BillingCalculatorService } from 'src/billing/billing-calculator.service';
import { MeterType } from 'src/contracts/enums/contract.enum';
import { MeterReadingsService } from 'src/meter-readings/meter-readings.service';

describe('US-14 MeterReadingsService', () => {
  const period = '2026-11';
  const roomId = 'room';
  const electric = MeterType.ELECTRICITY;
  const water = MeterType.WATER;
  const payload = {
    period,
    items: [{ roomId, meterType: electric, currentReading: 1320 }],
  };
  const query = jest.fn();
  const manager = { query };
  const billableContracts = jest.fn();
  const service = new MeterReadingsService(
    {
      manager,
      transaction: async (work: (tx: typeof manager) => Promise<unknown>) =>
        work(manager),
    } as unknown as DataSource,
    { billableContracts } as unknown as BillingCalculatorService,
  );

  function rows({
    current = [] as object[],
    previous = [
      { room_id: roomId, meter_type: electric, current_reading: 1200 },
    ],
    issued = [] as object[],
    replacements = [] as object[],
  } = {}) {
    query
      .mockResolvedValueOnce([{ meter_type: electric }, { meter_type: water }])
      .mockResolvedValueOnce(current)
      .mockResolvedValueOnce(previous)
      .mockResolvedValueOnce(issued)
      .mockResolvedValueOnce(replacements);
  }

  beforeEach(() => {
    jest.resetAllMocks();
    billableContracts.mockResolvedValue([
      { room_id: roomId, room_code: 'P101', start_date: '2026-10-01' },
    ]);
  });

  it('uses contract handover readings for the first period, including zero', async () => {
    billableContracts.mockResolvedValueOnce([
      {
        room_id: roomId,
        room_code: 'P101',
        start_date: '2026-11-03',
        initial_water_reading: 0,
      },
    ]);
    rows({
      previous: [{ room_id: roomId, meter_type: water, current_reading: 50 }],
    });
    await expect(
      service.findAll({ period, meterType: water, missingOnly: true }),
    ).resolves.toEqual([
      expect.objectContaining({
        previousReading: 0,
        currentReading: null,
        consumption: null,
        isLocked: false,
      }),
    ]);
  });

  it('rejects writes for an unscheduled period before loading rooms', async () => {
    query.mockResolvedValueOnce([]);
    await expect(service.save(payload, 'manager')).rejects.toMatchObject({
      code: 'PERIOD_NOT_FOUND',
    });
    expect(billableContracts).not.toHaveBeenCalled();
  });

  it('rejects a locked room even when no current reading exists', async () => {
    query.mockResolvedValueOnce([{ id: 'period' }]);
    rows({ issued: [{ room_id: roomId }] });
    await expect(service.save(payload, 'manager')).rejects.toMatchObject({
      code: 'METER_READING_LOCKED',
    });
    expect(query).toHaveBeenCalledTimes(6);
  });

  it('does not write any row when another row in the batch decreases', async () => {
    query.mockResolvedValueOnce([{ id: 'period' }]);
    rows({
      previous: [
        { room_id: roomId, meter_type: electric, current_reading: 1200 },
        { room_id: roomId, meter_type: water, current_reading: 50 },
      ],
    });
    await expect(
      service.save(
        {
          period,
          items: [
            ...payload.items,
            { roomId, meterType: water, currentReading: 49 },
          ],
        },
        'manager',
      ),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [
        expect.objectContaining({
          field: 'items[1].currentReading',
          code: 'READING_DECREASED',
        }),
      ],
    });
    expect(query).toHaveBeenCalledTimes(6);
  });

  it.each([
    [1200, 0],
    [1320, 120],
  ])(
    'saves %i and returns consumption %i',
    async (currentReading, consumption) => {
      query.mockResolvedValueOnce([{ id: 'period' }]);
      rows();
      query.mockResolvedValueOnce([]);
      rows({
        current: [
          {
            room_id: roomId,
            meter_type: electric,
            current_reading: currentReading,
            is_locked: false,
            recorded_by: 'manager',
            recorded_by_name: 'Manager',
            recorded_at: new Date('2026-11-20T00:00:00Z'),
          },
        ],
      });
      await expect(
        service.save(
          { period, items: [{ roomId, meterType: electric, currentReading }] },
          'manager',
        ),
      ).resolves.toEqual([
        expect.objectContaining({
          previousReading: 1200,
          currentReading,
          consumption,
          recordedBy: { id: 'manager', fullName: 'Manager' },
        }),
      ]);
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('insert into public.meter_readings'),
        [
          roomId,
          electric,
          period,
          1200,
          currentReading,
          'manager',
          null,
          null,
          null,
        ],
      );
    },
  );
});
