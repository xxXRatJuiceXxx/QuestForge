import type { AdventurePublicationData } from '@api/adventures/adventure.projection.js';
import { type AdventureSnapshot, adventureSnapshotSchema } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

export function convertToAdventureSnapshot(adventure: AdventurePublicationData): AdventureSnapshot {
  return adventureSnapshotSchema.parse({
    ...adventure,
    schemaVersion: 1,
  });
}
