import { DomainError } from '@api/common/errors/domain.error.js';

export class ResourceConflictError extends DomainError {
  readonly code = 'RESOURCE_CONFLICT';
}
