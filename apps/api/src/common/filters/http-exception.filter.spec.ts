import { ArgumentsHost, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AllExceptionsFilter } from './http-exception.filter';

const answer = (exception: unknown) => {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: status.mock.calls[0][0] as number, body: JSON.stringify(json.mock.calls[0][0]) };
};

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('Invalid value: maria@example.com', { code, clientVersion: '5' });

describe('AllExceptionsFilter', () => {
  let logged: jest.SpyInstance;
  beforeEach(() => (logged = jest.spyOn(Logger.prototype, 'error').mockImplementation()));
  afterEach(() => logged.mockRestore());

  it.each([
    ['P2023', 400],
    ['P2025', 404],
    ['P2003', 409],
    ['P9999', 500],
  ])('answers %s with %i', (code, status) => {
    expect(answer(prismaError(code)).status).toBe(status);
  });

  it('keeps the status and message of our own errors', () => {
    const res = answer(new NotFoundException('No se encontró la cita'));
    expect(res.status).toBe(404);
    expect(res.body).toContain('No se encontró la cita');
  });

  it('never sends or logs the values of a query', () => {
    const res = answer(prismaError('P9999'));
    expect(res.body).not.toContain('maria@example.com');
    expect(logged).toHaveBeenCalled();
    expect(JSON.stringify(logged.mock.calls)).not.toContain('maria@example.com');
  });
});
