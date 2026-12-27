import type { AdventureSnapshot } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import type { PublicPlaythrough } from '@api/playthroughs/playthrough.projection.js';
import { AdventureStateError } from '@api/quest-runtime/errors/adventure-engine.error.js';
import { getAvailableTransitions } from '@api/quest-runtime/engine/adventure-engine.js';

export type PlaythroughState = ReturnType<typeof mapPlaythroughState>;

export function mapPlaythroughState({ currentSceneId, ...playthroughData }: PublicPlaythrough, { scenes, transitions }: AdventureSnapshot) {
  const currentScene = scenes.find((scene) => scene.id === currentSceneId);
  if (!currentScene) throw new AdventureStateError('No current scene found.');
  return {
    ...playthroughData,
    currentScene,
    availableTransitions: getAvailableTransitions(currentScene, transitions).map(({ id, description }) => ({ id, description })),
  };
}
