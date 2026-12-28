import { type ArgumentsHost, HttpStatus, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { InvalidAdventureSnapshotError } from '@api/adventures/publication/invalid-adventure-snapshot.error.js';
import { DomainError } from '@api/common/errors/domain.error.js';
import { ResourceConflictError } from '@api/common/errors/resource-conflict.error.js';
import { ResourceNotFoundError } from '@api/common/errors/resource-not-found.error.js';
import { RevisionConflictError } from '@api/common/errors/revision-conflict.error.js';
import { DomainExceptionFilter } from '@api/common/filters/domain-exception.filter.js';
import { AdventureStateError, InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import { AdventureGraphError, GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';

class UnknownDomainError extends DomainError {
  readonly code = 'UNKNOWN_DOMAIN_ERROR';
}

async function replyFor(exception: DomainError) {
  const reply = vi.fn();
  const response = {};
  const host: ArgumentsHost = {
    getArgByIndex: vi.fn(),
    getArgs: vi.fn(),
    getType: vi.fn(),
    switchToHttp: () => ({ getRequest: vi.fn(), getResponse: vi.fn().mockReturnValue(response), getNext: vi.fn() }),
    switchToRpc: vi.fn(),
    switchToWs: vi.fn(),
  };
  const module = await Test.createTestingModule({
    providers: [DomainExceptionFilter, { provide: HttpAdapterHost, useValue: { httpAdapter: { reply } } }],
  }).compile();
  try {
    module.get(DomainExceptionFilter).catch(exception, host);
    return { reply, response };
  } finally {
    await module.close();
  }
}

afterEach(() => vi.restoreAllMocks());

describe('DomainExceptionFilter', () => {
  it.each([
    { exception: new AdventureGraphError('END scene is missing'), code: 'ADVENTURE_GRAPH_INVALID', statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request' },
    { exception: new GraphIntegrityError('Duplicate scene ID'), code: 'GRAPH_INTEGRITY_VIOLATION', statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request' },
    { exception: new InvalidTransitionError('Transition is not available'), code: 'INVALID_TRANSITION', statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request' },
    { exception: new PlaythroughCompletedError('Playthrough is completed'), code: 'PLAYTHROUGH_COMPLETED', statusCode: HttpStatus.CONFLICT, error: 'Conflict' },
    { exception: new RevisionConflictError('Draft revision conflict'), code: 'REVISION_CONFLICT', statusCode: HttpStatus.CONFLICT, error: 'Conflict' },
    { exception: new RevisionConflictError('Playthrough state conflict'), code: 'REVISION_CONFLICT', statusCode: HttpStatus.CONFLICT, error: 'Conflict' },
    { exception: new ResourceConflictError('Email уже используется'), code: 'RESOURCE_CONFLICT', statusCode: HttpStatus.CONFLICT, error: 'Conflict' },
    { exception: new ResourceNotFoundError('Adventure not found'), code: 'RESOURCE_NOT_FOUND', statusCode: HttpStatus.NOT_FOUND, error: 'Not Found' },
  ])('replies with $statusCode and $code while preserving the original message', async ({ exception, statusCode, code, error }) => {
    const { reply, response } = await replyFor(exception);
    expect(reply).toHaveBeenCalledExactlyOnceWith(response, { statusCode, code, error, message: exception.message }, statusCode);
  });

  it('keeps structured issues for invalid publication snapshots', async () => {
    const issues = z.object({ title: z.string().min(1) }).safeParse({ title: '' }).error!.issues;
    const { reply, response } = await replyFor(new InvalidAdventureSnapshotError(issues));

    expect(reply).toHaveBeenCalledExactlyOnceWith(response, { statusCode: 400, code: 'INVALID_ADVENTURE_SNAPSHOT', error: 'Bad Request', message: issues }, 400);
  });

  it.each([
    { exception: new AdventureStateError('Private scene context'), code: 'ADVENTURE_STATE_INVALID' },
    { exception: new UnknownDomainError('Private details about an unhandled exception'), code: 'UNKNOWN_DOMAIN_ERROR' },
  ])('logs $code internally and returns a generic code and message to the client', async ({ exception }) => {
    const logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const { reply, response } = await replyFor(exception);

    expect(reply).toHaveBeenCalledExactlyOnceWith(
      response,
      { statusCode: 500, code: 'INTERNAL_SERVER_ERROR', error: 'Internal Server Error', message: 'Internal server error' },
      500,
    );
    expect(logError).toHaveBeenCalledExactlyOnceWith(exception);
  });
});
