import { describe, expect, it } from 'vitest';
import type { AdventurePublicationData } from '@api/adventures/adventure.projection.js';
import { convertToAdventureSnapshot } from '@api/adventures/publication/adventure-snapshot.mapper.js';
import { InvalidAdventureSnapshotError } from '@api/adventures/publication/invalid-adventure-snapshot.error.js';

const startId = 'ab000000-0000-4000-8000-000000000001';
const endId = 'ab000000-0000-4000-8000-000000000002';
const transitionId = 'ab000000-0000-4000-8000-000000000003';

const draft: AdventurePublicationData = {
  draftRevision: 7,
  title: '  Moonlit gate  ',
  description: '  Reach the castle  ',
  scenes: [
    { id: startId.toUpperCase(), name: '  Gate  ', sceneType: 'START', description: null, coordinateX: 120, coordinateY: 15 },
    { id: endId, name: '  Castle  ', sceneType: 'END', description: '  You made it  ', coordinateX: 40, coordinateY: -10 },
  ],
  transitions: [{ id: transitionId.toUpperCase(), sourceSceneId: startId, targetSceneId: endId.toUpperCase(), description: '  Go  ' }],
};

describe('convertToAdventureSnapshot', () => {
  it('creates a normalized v1 snapshot without the revision and editor coordinates', () => {
    const input = structuredClone(draft);
    expect(convertToAdventureSnapshot(input)).toEqual({
      schemaVersion: 1,
      title: 'Moonlit gate',
      description: 'Reach the castle',
      scenes: [
        { id: startId, name: 'Gate', sceneType: 'START', description: null },
        { id: endId, name: 'Castle', sceneType: 'END', description: 'You made it' },
      ],
      transitions: [{ id: transitionId, sourceSceneId: startId, targetSceneId: endId, description: 'Go' }],
    });
    expect(input).toEqual(draft);
  });

  it.each([null, '   '])('rejects a regular scene with description %j', (description) => {
    const scenes: AdventurePublicationData['scenes'] = [...draft.scenes, { ...draft.scenes[0], sceneType: 'SCENE', description }];
    expect(() => convertToAdventureSnapshot({ ...draft, scenes })).toThrow(InvalidAdventureSnapshotError);
  });

  it('rejects an invalid transition UUID', () => {
    const transitions = [{ ...draft.transitions[0], targetSceneId: 'not-a-uuid' }];
    expect(() => convertToAdventureSnapshot({ ...draft, transitions })).toThrow(
      expect.objectContaining({
        name: 'InvalidAdventureSnapshotError',
        issues: [expect.objectContaining({ path: ['transitions', 0, 'targetSceneId'] })],
      }),
    );
  });
});
