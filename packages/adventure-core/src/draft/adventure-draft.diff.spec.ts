import { describe, expect, it } from 'vitest';
import { calculateSceneDiff, calculateTransitionDiff, compareAdventureDrafts, type DraftScene, type DraftTransition } from '../index.js';
import { hasChanges } from '../utils/calculate-diff.js';

const scene: DraftScene = { id: 'scene', name: 'Forest', sceneType: 'SCENE', description: null, coordinateX: 0, coordinateY: 0 };
const transition: DraftTransition = { id: 'edge', sourceSceneId: 'start', targetSceneId: 'end', description: null };
const emptyDiff = { toCreate: [], toUpdate: [], toDelete: [] };

describe('calculateSceneDiff', () => {
  it('creates new scenes, updates retained scenes and removes missing IDs', () => {
    const removed = { ...scene, id: 'removed' };
    const unchanged = { ...scene, id: 'unchanged' };
    const added = { ...scene, id: 'added' };
    const updated = { ...scene, name: 'Cave' };
    const diff = calculateSceneDiff([scene, removed, unchanged], [added, { ...unchanged }, updated]);
    expect(diff).toEqual({ toCreate: [added], toUpdate: [updated], toDelete: [removed.id] });
    expect(hasChanges(diff)).toBe(true);
  });

  it.each<Partial<DraftScene>>([{ name: 'Cave' }, { description: 'Light a torch' }, { sceneType: 'START' }, { coordinateX: 10 }, { coordinateY: -10 }])(
    'detects a change in %j',
    (change) => {
      const updated = { ...scene, ...change };
      expect(calculateSceneDiff([scene], [updated])).toEqual({ ...emptyDiff, toUpdate: [updated] });
    },
  );

  it('ignores a change in array order', () => {
    const other = { ...scene, id: 'other' };
    const diff = calculateSceneDiff([scene, other], [{ ...other }, { ...scene }]);
    expect(diff).toEqual(emptyDiff);
    expect(hasChanges(diff)).toBe(false);
  });
});

describe('calculateTransitionDiff', () => {
  it.each<Partial<DraftTransition>>([{ sourceSceneId: 'other' }, { targetSceneId: 'other' }, { description: 'Take a side path' }])('detects a change in %j', (change) => {
    const updated = { ...transition, ...change };
    expect(calculateTransitionDiff([transition], [updated])).toEqual({ ...emptyDiff, toUpdate: [updated] });
  });

  it('distinguishes replacing an edge ID from updating its data', () => {
    const replacement = { ...transition, id: 'replacement' };
    expect(calculateTransitionDiff([transition], [replacement])).toEqual({ ...emptyDiff, toCreate: [replacement], toDelete: [transition.id] });
  });
});

describe('compareAdventureDrafts', () => {
  it('ignores revision and order when graph content is unchanged', () => {
    const otherScene = { ...scene, id: 'other' };
    const otherTransition = { ...transition, id: 'other-edge' };
    const existing = { draftRevision: 1, scenes: [scene, otherScene], transitions: [transition, otherTransition] };
    const incoming = { draftRevision: 2, scenes: [otherScene, scene], transitions: [otherTransition, transition] };
    expect(compareAdventureDrafts(existing, incoming)).toEqual({ sceneDiff: emptyDiff, transitionDiff: emptyDiff, hasChanges: false });
  });

  it('reports scene and transition changes independently', () => {
    const updatedScene = { ...scene, name: 'Cave' };
    const existing = { scenes: [scene], transitions: [transition] };
    expect(compareAdventureDrafts(existing, { ...existing, scenes: [updatedScene] })).toEqual({
      sceneDiff: { ...emptyDiff, toUpdate: [updatedScene] },
      transitionDiff: emptyDiff,
      hasChanges: true,
    });
    expect(compareAdventureDrafts(existing, { ...existing, transitions: [] })).toEqual({
      sceneDiff: emptyDiff,
      transitionDiff: { ...emptyDiff, toDelete: [transition.id] },
      hasChanges: true,
    });
  });
});
