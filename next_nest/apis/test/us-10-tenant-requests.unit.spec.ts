import type { DataSource } from 'typeorm';
import { Role } from 'src/auth/enums/role.enum';
import type { CurrentUser } from 'src/auth/types/current-user';
import type { NotificationsService } from 'src/notifications/notifications.service';
import type { OccupantsService } from 'src/occupants/occupants.service';
import {
  OccupantChangeAction,
  RequestType,
} from 'src/tenant-requests/dto/tenant-request.dto';
import { TenantRequestsService } from 'src/tenant-requests/tenant-requests.service';
import { UserStatus } from 'src/users/enums/user-status.enum';

describe('US-10 TenantRequestsService', () => {
  const user: CurrentUser = {
    id: 'tenant',
    username: 'tenant',
    fullName: 'Tenant',
    roles: [Role.TENANT],
    status: UserStatus.ACTIVE,
    mustChangePassword: false,
    sessionId: 'session',
    tenant: {
      roomId: 'room',
      roomCode: 'P101',
      contractId: '00000000-0000-4000-8000-000000000001',
      occupantId: 'primary',
      readOnlyUntil: null,
    },
  };
  const contractId = user.tenant!.contractId;
  const ctx = {
    requestId: 'trace',
    user: { ...user, id: 'manager', roles: [Role.MANAGER], tenant: null },
  };
  const proposedData = {
    fullName: 'Test Occupant',
    dateOfBirth: '2000-02-20',
    hometown: 'Ha Noi',
    idNumber: '034200001234',
  };
  const payload = {
    type: RequestType.OCCUPANT_CHANGE,
    title: 'Add occupant',
    occupantChange: { action: OccupantChangeAction.ADD, proposedData },
  };
  const pending: Awaited<ReturnType<TenantRequestsService['findOne']>> = {
    id: 'request',
    type: RequestType.OCCUPANT_CHANGE,
    roomId: 'room',
    roomCode: 'P101',
    contractId,
    title: payload.title,
    description: null,
    status: 'PENDING',
    occupantChange: {
      ...payload.occupantChange,
      occupantId: null,
      moveOutDate: null,
    },
    submittedBy: { id: user.id, fullName: user.fullName },
    submittedAt: '2026-11-20T08:00:00+07:00',
    handledBy: null,
    handledAt: null,
    responseNote: null,
  };
  const query = jest.fn();
  const manager = { query };
  const createIn = jest.fn();
  const moveOutIn = jest.fn();
  const notify = jest.fn();
  const service = new TenantRequestsService(
    {
      manager,
      transaction: async (work: (tx: typeof manager) => Promise<unknown>) =>
        work(manager),
    } as unknown as DataSource,
    { createIn, moveOutIn } as unknown as OccupantsService,
    { create: notify } as unknown as NotificationsService,
  );

  beforeEach(() => jest.resetAllMocks());
  afterEach(() => jest.restoreAllMocks());

  it('creates a pending request using the tenant session without changing occupants', async () => {
    query.mockResolvedValueOnce([{ id: 'request' }]);
    const read = jest.spyOn(service, 'findOne').mockResolvedValueOnce(pending);
    await expect(service.create(user, payload)).resolves.toMatchObject({
      status: 'PENDING',
    });
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('insert into public.tenant_requests'),
      [
        RequestType.OCCUPANT_CHANGE,
        'room',
        contractId,
        'Add occupant',
        null,
        OccupantChangeAction.ADD,
        null,
        expect.any(String),
        null,
        'PENDING',
        'tenant',
      ],
    );
    expect(read).toHaveBeenCalledWith('request');
    expect(createIn).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('rejects an incomplete ADD proposal before writing', async () => {
    const { fullName, dateOfBirth, hometown } = proposedData;
    await expect(
      service.create(user, {
        ...payload,
        occupantChange: {
          action: OccupantChangeAction.ADD,
          proposedData: { fullName, dateOfBirth, hometown },
        },
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: expect.arrayContaining([
        expect.objectContaining({
          field: 'occupantChange.proposedData.idNumber',
        }),
      ]),
    });
    expect(query).not.toHaveBeenCalled();
  });

  it('blocks submissions from a read-only tenant', async () => {
    await expect(
      service.create({ ...user, status: UserStatus.READ_ONLY }, payload),
    ).rejects.toMatchObject({ code: 'TENANT_READ_ONLY' });
    expect(query).not.toHaveBeenCalled();
  });

  it('returns not found for an occupant outside the tenant contract', async () => {
    query.mockResolvedValueOnce([]);
    await expect(
      service.create(user, {
        ...payload,
        occupantChange: {
          action: OccupantChangeAction.MOVE_OUT,
          occupantId: 'other',
          moveOutDate: '2026-11-30',
        },
      }),
    ).rejects.toMatchObject({ code: 'RESOURCE_NOT_FOUND' });
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('contract_occupants'),
      [contractId, 'other'],
    );
  });

  it('applies an ADD proposal and notifies the tenant when approved', async () => {
    query.mockResolvedValueOnce([{}]).mockResolvedValueOnce([]);
    jest
      .spyOn(service, 'findOne')
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce({ ...pending, status: 'APPROVED' });
    await expect(service.approve('request', {}, ctx)).resolves.toMatchObject({
      status: 'APPROVED',
    });
    expect(createIn).toHaveBeenCalledWith(
      manager,
      'room',
      expect.objectContaining({ ...proposedData, contractId }),
      ctx,
    );
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('update public.tenant_requests'),
      ['request', 'APPROVED', 'manager', null],
    );
    expect(notify).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        userId: 'tenant',
        type: 'REQUEST_PROCESSED',
        relatedId: 'request',
      }),
    );
  });

  it('requires a rejection reason and leaves occupants untouched after rejection', async () => {
    expect(() => service.reject('request', {}, ctx)).toThrow();
    expect(query).not.toHaveBeenCalled();
    query.mockResolvedValueOnce([{}]).mockResolvedValueOnce([]);
    jest
      .spyOn(service, 'findOne')
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce({ ...pending, status: 'REJECTED' });
    await expect(
      service.reject('request', { responseNote: 'Missing documentation' }, ctx),
    ).resolves.toMatchObject({ status: 'REJECTED' });
    expect(query).toHaveBeenLastCalledWith(
      expect.stringContaining('update public.tenant_requests'),
      ['request', 'REJECTED', 'manager', 'Missing documentation'],
    );
    expect(createIn).not.toHaveBeenCalled();
    expect(moveOutIn).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('does not process an already closed request twice', async () => {
    query.mockResolvedValueOnce([{}]);
    jest
      .spyOn(service, 'findOne')
      .mockResolvedValueOnce({ ...pending, status: 'APPROVED' });
    await expect(service.approve('request', {}, ctx)).rejects.toMatchObject({
      code: 'REQUEST_ALREADY_PROCESSED',
    });
    expect(createIn).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
