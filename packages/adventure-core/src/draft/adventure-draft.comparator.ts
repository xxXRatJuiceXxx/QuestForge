import type { AdventureDraft } from './adventure-draft.schema.js';
import { calculateSceneDiff, calculateTransitionDiff, hasSceneChanged, hasTransitionChanged } from './adventure-draft.diff.js';
import { hasChanges } from '../utils/calculate-diff.js';

type DraftGraph = Pick<AdventureDraft, 'scenes' | 'transitions'>;

export function compareAdventureDrafts(
  existing: DraftGraph,
  incoming: DraftGraph,
): {
  sceneDiff: ReturnType<typeof calculateSceneDiff>;
  transitionDiff: ReturnType<typeof calculateTransitionDiff>;
  hasChanges: boolean;
} {
  const sceneDiff = calculateSceneDiff(existing.scenes, incoming.scenes);
  const transitionDiff = calculateTransitionDiff(existing.transitions, incoming.transitions);
  return { sceneDiff, transitionDiff, hasChanges: hasChanges(sceneDiff) || hasChanges(transitionDiff) };
}

export function hasDraftChanges(saved: DraftGraph, current: DraftGraph): boolean {
  return hasCollectionChanges(saved.scenes, current.scenes, hasSceneChanged) || hasCollectionChanges(saved.transitions, current.transitions, hasTransitionChanged);
}

function hasCollectionChanges<T extends { id: string }>(saved: readonly T[], current: readonly T[], hasChanged: (saved: T, current: T) => boolean): boolean {
  if (saved.length !== current.length) return true;

  const unmatchedById = new Map(saved.map((item) => [item.id, item]));
  for (const currentItem of current) {
    const savedItem = unmatchedById.get(currentItem.id);
    if (!savedItem || hasChanged(savedItem, currentItem)) return true;
    unmatchedById.delete(currentItem.id);
  }
  return false;
}
