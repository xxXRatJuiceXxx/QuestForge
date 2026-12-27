export class AdventureGraphError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdventureGraphError';
  }
}

export class GraphIntegrityError extends AdventureGraphError {
  constructor(message: string) {
    super(message);
    this.name = 'GraphIntegrityError';
  }
}
