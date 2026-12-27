import { DomainError } from '@api/common/errors/domain.error.js';

export class ResourceNotFoundError extends DomainError {
  readonly code = 'RESOURCE_NOT_FOUND';
}
