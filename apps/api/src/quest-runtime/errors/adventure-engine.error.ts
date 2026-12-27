import { DomainError } from '@api/common/errors/domain.error.js';

export class AdventureStateError extends DomainError {
  readonly code = 'ADVENTURE_STATE_INVALID';
}

export class PlaythroughCompletedError extends DomainError {
  readonly code = 'PLAYTHROUGH_COMPLETED';
}

export class InvalidTransitionError extends DomainError {
  readonly code = 'INVALID_TRANSITION';
}
