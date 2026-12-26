import type { DraftScene, DraftTransition } from '@api/adventures/schemas/adventure-draft.schema.js';

export function calculateSceneDiff(existingScenes: readonly DraftScene[], incomingScenes: readonly DraftScene[]) {
  return calculateDiff(existingScenes, incomingScenes, hasSceneChanged);
}

export function calculateTransitionDiff(existingTransitions: readonly DraftTransition[], incomingTransitions: readonly DraftTransition[]) {
  return calculateDiff(existingTransitions, incomingTransitions, hasTransitionChanged);
}

interface DiffResult<T> {
  toCreate: T[];
  toUpdate: T[];
  toDelete: string[];
}

export function hasChanges(diff: DiffResult<unknown>): boolean {
  return diff.toCreate.length > 0 || diff.toUpdate.length > 0 || diff.toDelete.length > 0;
}

export function calculateDiff<T extends { id: string }>(
  existingItems: readonly T[],
  incomingItems: readonly T[],
  hasChanged: (existingItem: T, incomingItem: T) => boolean,
): DiffResult<T> {
  const existingItemsById = new Map(existingItems.map((existingItem) => [existingItem.id, existingItem]));
  const toCreate: T[] = [];
  const toUpdate: T[] = [];

  for (const incomingItem of incomingItems) {
    const existingItem = existingItemsById.get(incomingItem.id);
    if (!existingItem) {
      toCreate.push(incomingItem);
      continue;
    }
    if (hasChanged(existingItem, incomingItem)) toUpdate.push(incomingItem);
    existingItemsById.delete(incomingItem.id);
  }

  return {
    toCreate,
    toUpdate,
    toDelete: [...existingItemsById.keys()],
  };
}

function hasSceneChanged(existingScene: DraftScene, incomingScene: DraftScene): boolean {
  return (
    existingScene.name !== incomingScene.name ||
    existingScene.description !== incomingScene.description ||
    existingScene.sceneType !== incomingScene.sceneType ||
    existingScene.coordinateX !== incomingScene.coordinateX ||
    existingScene.coordinateY !== incomingScene.coordinateY
  );
}

function hasTransitionChanged(existingTransition: DraftTransition, incomingTransition: DraftTransition): boolean {
  return (
    existingTransition.sourceSceneId !== incomingTransition.sourceSceneId ||
    existingTransition.description !== incomingTransition.description ||
    existingTransition.targetSceneId !== incomingTransition.targetSceneId
  );
}
