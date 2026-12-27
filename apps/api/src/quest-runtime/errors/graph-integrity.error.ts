import { DomainError } from '@api/common/errors/domain.error.js';

type AdventureGraphErrorCode = 'ADVENTURE_GRAPH_INVALID' | 'GRAPH_INTEGRITY_VIOLATION';

export class AdventureGraphError extends DomainError {
  readonly code: AdventureGraphErrorCode = 'ADVENTURE_GRAPH_INVALID';
}

export class GraphIntegrityError extends AdventureGraphError {
  override readonly code = 'GRAPH_INTEGRITY_VIOLATION';
}
