import type { AdventureDraft } from './adventure-draft.schema.js';
import { calculateSceneDiff, calculateTransitionDiff, hasChanges } from './adventure-draft.diff.js';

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
