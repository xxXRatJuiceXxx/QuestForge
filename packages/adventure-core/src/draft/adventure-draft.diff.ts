import type { DraftScene, DraftTransition } from './adventure-draft.schema.js';
import { calculateDiff, type DiffResult } from '../utils/calculate-diff.js';

export function calculateSceneDiff(existingScenes: readonly DraftScene[], incomingScenes: readonly DraftScene[]): DiffResult<DraftScene> {
  return calculateDiff(existingScenes, incomingScenes, hasSceneChanged);
}

export function calculateTransitionDiff(existingTransitions: readonly DraftTransition[], incomingTransitions: readonly DraftTransition[]): DiffResult<DraftTransition> {
  return calculateDiff(existingTransitions, incomingTransitions, hasTransitionChanged);
}

export function hasSceneChanged(existingScene: DraftScene, incomingScene: DraftScene): boolean {
  return (
    existingScene.name !== incomingScene.name ||
    existingScene.description !== incomingScene.description ||
    existingScene.sceneType !== incomingScene.sceneType ||
    existingScene.coordinateX !== incomingScene.coordinateX ||
    existingScene.coordinateY !== incomingScene.coordinateY
  );
}

export function hasTransitionChanged(existingTransition: DraftTransition, incomingTransition: DraftTransition): boolean {
  return (
    existingTransition.sourceSceneId !== incomingTransition.sourceSceneId ||
    existingTransition.description !== incomingTransition.description ||
    existingTransition.targetSceneId !== incomingTransition.targetSceneId
  );
}
