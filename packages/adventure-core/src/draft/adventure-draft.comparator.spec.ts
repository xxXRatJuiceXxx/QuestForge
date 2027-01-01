import { describe, expect, it } from 'vitest';
import { hasDraftChanges } from './adventure-draft.comparator.js';
import type { AdventureDraft, DraftScene, DraftTransition } from './adventure-draft.schema.js';

const start: DraftScene = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Start',
  sceneType: 'START',
  description: null,
  coordinateX: 0,
  coordinateY: 0,
};
const middle: DraftScene = { ...start, id: 'a0000000-0000-4000-8000-000000000002', name: 'Forest', sceneType: 'SCENE' };
const end: DraftScene = { ...start, id: 'a0000000-0000-4000-8000-000000000003', name: 'End', sceneType: 'END' };
const extraScene: DraftScene = { ...middle, id: 'a0000000-0000-4000-8000-000000000004', name: 'Cave' };
const firstTransition: DraftTransition = {
  id: 'b0000000-0000-4000-8000-000000000001',
  sourceSceneId: start.id,
  targetSceneId: middle.id,
  description: null,
};
const secondTransition: DraftTransition = {
  id: 'b0000000-0000-4000-8000-000000000002',
  sourceSceneId: middle.id,
  targetSceneId: end.id,
  description: null,
};
const draft: AdventureDraft = { draftRevision: 7, scenes: [start, middle, end], transitions: [firstTransition, secondTransition] };

describe('hasDraftChanges', () => {
  it('treats two empty drafts as unchanged', () => {
    expect(hasDraftChanges({ ...draft, scenes: [], transitions: [] }, { ...draft, scenes: [], transitions: [] })).toBe(false);
  });

  it('treats distinct copies of the same draft as unchanged', () => {
    expect(hasDraftChanges(draft, structuredClone(draft))).toBe(false);
  });

  it('ignores a change to the revision alone', () => {
    const current = { ...draft, draftRevision: draft.draftRevision + 1 };
    expect(hasDraftChanges(draft, current)).toBe(false);
  });

  it('ignores reordered scenes and transitions', () => {
    const current = { ...draft, scenes: [...draft.scenes].reverse(), transitions: [...draft.transitions].reverse() };
    expect(hasDraftChanges(draft, current)).toBe(false);
  });

  it('detects an added scene', () => {
    const current = { ...draft, scenes: [...draft.scenes, extraScene] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects a removed scene', () => {
    const saved = { ...draft, scenes: [...draft.scenes, extraScene] };
    expect(hasDraftChanges(saved, draft)).toBe(true);
  });

  it('detects a renamed scene', () => {
    const current = { ...draft, scenes: [{ ...start, name: 'Trailhead' }, middle, end] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it.each([{ coordinateX: -16.5 }, { coordinateY: 23.75 }])('detects a scene coordinate change %j', (coordinates) => {
    const current = { ...draft, scenes: [{ ...start, ...coordinates }, middle, end] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects an edited transition description', () => {
    const current = { ...draft, transitions: [{ ...firstTransition, description: 'Take the trail' }, secondTransition] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects a different target scene for a transition', () => {
    const current = { ...draft, transitions: [{ ...firstTransition, targetSceneId: end.id }, secondTransition] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects replacing an element with a different ID at the same length', () => {
    const replacement = { ...firstTransition, id: 'b0000000-0000-4000-8000-000000000003' };
    const current = { ...draft, transitions: [replacement, secondTransition] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects a change limited to the last scene', () => {
    const current = { ...draft, scenes: [start, middle, { ...end, name: 'Treasure room' }] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects a change limited to the last transition', () => {
    const current = { ...draft, transitions: [firstTransition, { ...secondTransition, description: 'Open the door' }] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });

  it('detects replacing an element with a duplicate of another element', () => {
    const current = { ...draft, transitions: [firstTransition, { ...firstTransition }] };
    expect(hasDraftChanges(draft, current)).toBe(true);
  });
});
