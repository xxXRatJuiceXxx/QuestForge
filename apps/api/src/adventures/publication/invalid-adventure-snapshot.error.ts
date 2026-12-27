import type { ZodIssue } from 'zod';
import { DomainError } from '@api/common/errors/domain.error.js';

export class InvalidAdventureSnapshotError extends DomainError {
  readonly code = 'INVALID_ADVENTURE_SNAPSHOT';

  constructor(readonly issues: readonly ZodIssue[]) {
    super('Adventure snapshot is invalid');
  }
}
