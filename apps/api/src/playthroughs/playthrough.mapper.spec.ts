import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { mapPlaythroughState } from '@api/playthroughs/playthrough.mapper.js';
import type { PublicPlaythrough } from '@api/playthroughs/playthrough.projection.js';
import { AdventureStateError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import type { AdventureSnapshot } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

const start = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null } as const;
const end = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: 'You made it' } as const;
const outgoing = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: end.id, description: 'Go' };
const incoming = { id: randomUUID(), sourceSceneId: end.id, targetSceneId: start.id, description: null };
const snapshot: AdventureSnapshot = {
  schemaVersion: 1,
  title: 'The northern gate',
  description: 'Reach the castle',
  scenes: [start, end],
  transitions: [outgoing, incoming],
};
const playthrough: PublicPlaythrough = {
  id: randomUUID(),
  adventureVersionId: randomUUID(),
  currentSceneId: start.id,
  revision: 3,
  status: 'IN_PROGRESS',
  startedAt: new Date('2026-01-01T10:00:00Z'),
  updatedAt: new Date('2026-01-01T10:01:00Z'),
  completedAt: null,
};

describe('mapPlaythroughState', () => {
  it('projects the current scene and exposes only the ID and description of outgoing transitions', () => {
    expect(mapPlaythroughState(playthrough, snapshot)).toEqual({
      id: playthrough.id,
      adventureVersionId: playthrough.adventureVersionId,
      revision: 3,
      status: 'IN_PROGRESS',
      startedAt: playthrough.startedAt,
      updatedAt: playthrough.updatedAt,
      completedAt: null,
      currentScene: start,
      availableTransitions: [{ id: outgoing.id, description: outgoing.description }],
    });
  });

  it('preserves completion metadata and provides no options on END', () => {
    const completedAt = new Date('2026-01-01T10:02:00Z');
    expect(mapPlaythroughState({ ...playthrough, currentSceneId: end.id, status: 'COMPLETED', completedAt }, snapshot)).toMatchObject({
      status: 'COMPLETED',
      currentScene: end,
      completedAt,
      availableTransitions: [],
    });
  });

  it('raises a domain error when the persisted scene is missing from the snapshot', () => {
    expect(() => mapPlaythroughState({ ...playthrough, currentSceneId: randomUUID() }, snapshot)).toThrow(AdventureStateError);
  });
});
