import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { advanceScene, getAvailableTransitions, getStartScene } from '@api/quest-runtime/engine/adventure-engine.js';
import { AdventureStateError, InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

const start: Scene = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null };
const forest: Scene = { id: randomUUID(), sceneType: 'SCENE', name: 'Forest', description: 'Follow the path' };
const end: Scene = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: null };
const enterForest: Transition = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: forest.id, description: null };
const enterCastle: Transition = { id: randomUUID(), sourceSceneId: forest.id, targetSceneId: end.id, description: null };
const snapshot: AdventureSnapshot = {
  schemaVersion: 1,
  title: 'The journey',
  description: 'Reach the castle',
  scenes: [forest, end, start],
  transitions: [enterCastle, enterForest],
};

describe('getStartScene', () => {
  it('finds START independently of the scene order', () => {
    expect(getStartScene(snapshot)).toEqual(start);
  });

  it('rejects a snapshot without START', () => {
    const withoutStart = { ...snapshot, scenes: [forest, end], transitions: [enterCastle] };
    expect(() => getStartScene(withoutStart)).toThrow(AdventureStateError);
  });
});

describe('getAvailableTransitions', () => {
  it('returns only outgoing transitions of the current scene', () => {
    const shortcut: Transition = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: end.id, description: 'Take the shortcut' };
    expect(getAvailableTransitions(start, [enterCastle, enterForest, shortcut])).toEqual([enterForest, shortcut]);
  });

  it('returns an empty list for END even if the snapshot contains an outgoing transition', () => {
    const outgoing: Transition = { id: randomUUID(), sourceSceneId: end.id, targetSceneId: forest.id, description: null };
    expect(getAvailableTransitions(end, [...snapshot.transitions, outgoing])).toEqual([]);
  });
});

describe('advanceScene', () => {
  it('moves to the target scene and keeps the playthrough active', () => {
    expect(advanceScene(snapshot, start.id, enterForest.id)).toEqual({ scene: forest, isCompleted: false });
  });

  it('completes the playthrough on entering END', () => {
    expect(advanceScene(snapshot, forest.id, enterCastle.id)).toEqual({ scene: end, isCompleted: true });
  });

  it('rejects attempts to advance from END', () => {
    expect(() => advanceScene(snapshot, end.id, enterForest.id)).toThrow(PlaythroughCompletedError);
  });

  it('rejects a missing current scene', () => {
    expect(() => advanceScene(snapshot, randomUUID(), enterForest.id)).toThrow(AdventureStateError);
  });

  it('rejects a transition whose target scene is missing', () => {
    const missingTarget = { ...snapshot, scenes: [start, end] };
    expect(() => advanceScene(missingTarget, start.id, enterForest.id)).toThrow(AdventureStateError);
  });

  it('rejects an existing transition that starts in a different scene', () => {
    expect(() => advanceScene(snapshot, start.id, enterCastle.id)).toThrow(InvalidTransitionError);
  });
});
