import { PrismaService } from '../prisma/prisma.service';
import { ContactsService } from './contacts.service';

describe('recording a WhatsApp contact (#22)', () => {
  const client = { role: 'CLIENT', anonymizedAt: null, promotionsConsent: false, consentFormVersion: 'v01' };
  const prisma = {
    user: { findUnique: jest.fn() },
    clientContact: { findFirst: jest.fn(), create: jest.fn().mockResolvedValue({}) },
  };
  const service = new ContactsService(prisma as unknown as PrismaService);

  beforeEach(() => {
    prisma.user.findUnique.mockResolvedValue(client);
    prisma.clientContact.findFirst.mockResolvedValue(null);
    prisma.clientContact.create.mockClear();
  });

  it('records the permission request the first time', async () => {
    await service.record('c1', 'PERMISSION' as never, 'u1');
    expect(prisma.clientContact.create).toHaveBeenCalledWith({ data: { clientId: 'c1', type: 'PERMISSION', sentById: 'u1' } });
  });

  it('refuses to ask for permission twice', async () => {
    prisma.clientContact.findFirst.mockResolvedValue({ sentAt: new Date() });
    await expect(service.record('c1', 'PERMISSION' as never, 'u1')).rejects.toThrow('no está permitido');
  });

  it('refuses an offer without her promotions authorisation', async () => {
    await expect(service.record('c1', 'OFFER' as never, 'u1')).rejects.toThrow('no está permitido');
    expect(prisma.clientContact.create).not.toHaveBeenCalled();
  });

  it('never records contacts of erased clients', async () => {
    prisma.user.findUnique.mockResolvedValue({ ...client, anonymizedAt: new Date() });
    await expect(service.record('c1', 'REMINDER' as never, 'u1')).rejects.toThrow('No se encontró');
  });
});
