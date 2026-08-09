import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(
    error: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (error.code === 'P2002') {
      const exception = new ConflictException('A unique value already exists');
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    if (error.code === 'P2003') {
      const exception = new UnprocessableEntityException(
        'The referenced record is invalid',
      );
      response.status(exception.getStatus()).json(exception.getResponse());
      return;
    }

    throw error;
  }
}
