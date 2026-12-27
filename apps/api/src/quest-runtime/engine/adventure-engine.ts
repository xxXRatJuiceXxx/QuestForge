import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import type { AdvanceSceneResult } from '@api/quest-runtime/engine/adventure-engine.types.js';
import { AdventureStateError, InvalidTransitionError, PlaythroughCompletedError } from '@api/quest-runtime/errors/adventure-engine.error.js';

export function getStartScene({ scenes }: AdventureSnapshot): Scene {
  const startScene = scenes.find((scene) => scene.sceneType === 'START');
  if (!startScene) throw new AdventureStateError('START scene not found');
  return startScene;
}
export function getAvailableTransitions(currentScene: Scene, transitions: readonly Transition[]): Transition[] {
  if (currentScene.sceneType === 'END') return [];
  return transitions.filter((transition) => transition.sourceSceneId === currentScene.id);
}

export function advanceScene({ scenes, transitions }: AdventureSnapshot, currentSceneId: string, transitionId: string): AdvanceSceneResult {
  const currentScene = scenes.find((scene) => scene.id === currentSceneId);
  if (!currentScene) throw new AdventureStateError('Current scene not found');
  if (currentScene.sceneType === 'END') throw new PlaythroughCompletedError('Playthrough already completed');
  const availableTransitions = getAvailableTransitions(currentScene, transitions);
  const transition = availableTransitions.find((item) => item.id === transitionId);
  if (!transition) throw new InvalidTransitionError('Transition is not available');
  const targetScene = scenes.find((scene) => scene.id === transition.targetSceneId);
  if (!targetScene) throw new AdventureStateError('Target scene not found');
  return {
    scene: targetScene,
    isCompleted: targetScene.sceneType === 'END',
  };
}
