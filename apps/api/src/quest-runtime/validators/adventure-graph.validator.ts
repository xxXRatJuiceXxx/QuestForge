import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import { validateGraphIntegrity } from '@api/quest-runtime/validators/graph-integrity.validator.js';

export function validateAdventureGraph({ scenes, transitions }: AdventureSnapshot): void {
  validateGraphIntegrity(scenes, transitions);

  const startScene = scenes.find((scene) => scene.sceneType === 'START');
  if (!startScene) throw new Error('START scene is missing');

  const [endScene, extraEndScene] = scenes.filter((scene) => scene.sceneType === 'END');
  if (!endScene) throw new Error('END scene is missing');
  if (extraEndScene) throw new Error('Scene already exists: END');

  const scenesById = new Map(scenes.map((scene) => [scene.id, scene]));
  const outgoingTransitions = new Map<string, Transition[]>();

  for (const transition of transitions) {
    const { sourceSceneId, targetSceneId } = transition;
    if (targetSceneId === startScene.id) throw new Error('Invalid transition to Start');
    if (sourceSceneId === endScene.id) throw new Error('Invalid transition from End');

    const outgoing = outgoingTransitions.get(sourceSceneId) ?? [];
    outgoing.push(transition);
    outgoingTransitions.set(sourceSceneId, outgoing);
  }

  validateTraversal(startScene, scenesById, outgoingTransitions);
}

function validateTraversal(startScene: Scene, scenesById: ReadonlyMap<string, Scene>, outgoingTransitions: ReadonlyMap<string, readonly Transition[]>): void {
  const visited = new Set<string>();
  let currentScene: Scene = startScene;
  while (true) {
    if (visited.has(currentScene.id)) throw new Error(`Cycle detected at scene: ${currentScene.id}`);
    visited.add(currentScene.id);
    if (currentScene.sceneType === 'END') break;
    const transitions = outgoingTransitions.get(currentScene.id) ?? [];
    if (transitions.length !== 1) throw new Error(`Scene ${currentScene.id} must have exactly one outgoing transition, found ${transitions.length}`);
    const [transition] = transitions;
    if (!transition) throw new Error(`Missing transition for scene: ${currentScene.id}`);
    const nextScene = scenesById.get(transition.targetSceneId);
    if (!nextScene) throw new Error(`Scene not found: ${transition.targetSceneId}`);
    currentScene = nextScene;
  }
  if (visited.size !== scenesById.size) throw new Error('Adventure contains unreachable scenes');
}
