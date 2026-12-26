export class GraphIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GraphIntegrityError';
  }
}

export class AdventureGraphError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AdventureGraphError';
  }
}
