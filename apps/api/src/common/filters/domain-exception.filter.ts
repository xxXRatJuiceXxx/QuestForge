import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { InvalidAdventureSnapshotError } from '@api/adventures/publication/invalid-adventure-snapshot.error.js';
import { DomainError } from '@api/common/errors/domain.error.js';
import { ResourceConflictError } from '@api/common/errors/resource-conflict.error.js';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import { AdventureGraphError } from '@api/quest-runtime/errors/graph-integrity.error.js';

@Injectable()
@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter<DomainError> {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: DomainError, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const { statusCode, error, message } = this.resolveError(exception);
    const code = statusCode === HttpStatus.INTERNAL_SERVER_ERROR ? 'INTERNAL_SERVER_ERROR' : exception.code;
    httpAdapter.reply(host.switchToHttp().getResponse(), { statusCode, code, error, message }, statusCode);
  }

  private resolveError(exception: DomainError) {
    if (exception instanceof InvalidAdventureSnapshotError) {
      return { statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request', message: exception.issues };
    }
    if (exception instanceof AdventureGraphError || exception instanceof InvalidTransitionError) {
      return { statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request', message: exception.message };
    }
    if (exception instanceof PlaythroughCompletedError || exception instanceof RevisionConflictError || exception instanceof ResourceConflictError) {
      return { statusCode: HttpStatus.CONFLICT, error: 'Conflict', message: exception.message };
    }
    if (exception instanceof ResourceNotFoundError) {
      return { statusCode: HttpStatus.NOT_FOUND, error: 'Not Found', message: exception.message };
    }

    this.logger.error(exception);
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, error: 'Internal Server Error', message: 'Internal server error' };
  }
}
