import type { AdventurePublicationData } from '@api/adventures/adventure.projection.js';
import { InvalidAdventureSnapshotError } from '@api/adventures/publication/invalid-adventure-snapshot.error.js';
import { type AdventureSnapshot, adventureSnapshotSchema } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

export function convertToAdventureSnapshot(adventure: AdventurePublicationData): AdventureSnapshot {
  const result = adventureSnapshotSchema.safeParse({
    ...adventure,
    schemaVersion: 1,
  });
  if (!result.success) throw new InvalidAdventureSnapshotError(result.error.issues);
  return result.data;
}
