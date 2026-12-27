export class AdventureStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdventureStateError';
  }
}

export class PlaythroughCompletedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlaythroughCompletedError';
  }
}

export class InvalidTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTransitionError';
  }
}
