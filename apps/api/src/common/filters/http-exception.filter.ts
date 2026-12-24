import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

/** Prisma errors caused by the request, not by us: a malformed id or date, or a row that is gone or in use. */
const PRISMA_STATUS: Record<string, [HttpStatus, string]> = {
  P2002: [HttpStatus.CONFLICT, 'Ya existe un registro con esos datos'],
  P2003: [HttpStatus.CONFLICT, 'No se puede: hay otros datos que dependen de este'],
  P2023: [HttpStatus.BAD_REQUEST, 'Dato no válido'],
  P2025: [HttpStatus.NOT_FOUND, 'No se encontró lo que buscas'],
};

const fromPrisma = (exception: unknown): [HttpStatus, string] | undefined => {
  if (exception instanceof Prisma.PrismaClientKnownRequestError) return PRISMA_STATUS[exception.code];
  if (exception instanceof Prisma.PrismaClientValidationError) return [HttpStatus.BAD_REQUEST, 'Dato no válido'];
  return undefined;
};

/** Without the message: Prisma writes the values of the query in it, and they can be a client's data. */
const describe = (exception: unknown) => {
  if (!(exception instanceof Error)) return typeof exception;
  const code = 'code' in exception ? ` ${String(exception.code)}` : '';
  const frames = (exception.stack ?? '').split('\n').filter((line) => line.startsWith('    at '));
  return [`${exception.name}${code}`, ...frames.slice(0, 6)].join('\n');
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exResponse = exception.getResponse();
      if (typeof exResponse === 'string') {
        message = exResponse;
      } else if (typeof exResponse === 'object' && exResponse !== null) {
        const r = exResponse as Record<string, unknown>;
        message = (r['message'] as string | string[]) ?? message;
        error = (r['error'] as string) ?? error;
      }
      error = exception.name;
    } else {
      const known = fromPrisma(exception);
      if (known) [statusCode, message] = known;
      error = HttpStatus[statusCode];
      // A validation error is usually a bad id or date, but it can also be a bug of ours
      if (!known || exception instanceof Prisma.PrismaClientValidationError) this.logger.error(describe(exception));
    }

    response.status(statusCode).json({ statusCode, message, error });
  }
}
