import { DomainError } from '@api/common/errors/domain.error.js';

export class RevisionConflictError extends DomainError {
  readonly code = 'REVISION_CONFLICT';
}
