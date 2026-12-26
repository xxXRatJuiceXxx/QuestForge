import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import { validateGraphIntegrity } from '@api/quest-runtime/validators/graph-integrity.validator.js';
import { AdventureGraphError } from '@api/quest-runtime/errors/graph-integrity.error.js';

export function validateAdventureGraph({ scenes, transitions }: AdventureSnapshot): void {
  validateGraphIntegrity(scenes, transitions);

  const startScene = scenes.find((scene) => scene.sceneType === 'START');
  if (!startScene) throw new AdventureGraphError('START scene is missing');

  const [endScene, extraEndScene] = scenes.filter((scene) => scene.sceneType === 'END');
  if (!endScene) throw new AdventureGraphError('END scene is missing');
  if (extraEndScene) throw new AdventureGraphError('Scene already exists: END');

  const scenesById = new Map(scenes.map((scene) => [scene.id, scene]));
  const outgoingTransitions = new Map<string, Transition[]>();

  for (const transition of transitions) {
    const { sourceSceneId, targetSceneId } = transition;
    if (targetSceneId === startScene.id) throw new AdventureGraphError('Invalid transition to Start');
    if (sourceSceneId === endScene.id) throw new AdventureGraphError('Invalid transition from End');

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
    if (visited.has(currentScene.id)) throw new AdventureGraphError(`Cycle detected at scene: ${currentScene.id}`);
    visited.add(currentScene.id);
    if (currentScene.sceneType === 'END') break;
    const transitions = outgoingTransitions.get(currentScene.id) ?? [];
    if (transitions.length !== 1) throw new AdventureGraphError(`Scene ${currentScene.id} must have exactly one outgoing transition, found ${transitions.length}`);
    const [transition] = transitions;
    if (!transition) throw new AdventureGraphError(`Missing transition for scene: ${currentScene.id}`);
    const nextScene = scenesById.get(transition.targetSceneId);
    if (!nextScene) throw new AdventureGraphError(`Scene not found: ${transition.targetSceneId}`);
    currentScene = nextScene;
  }
  if (visited.size !== scenesById.size) throw new AdventureGraphError('Adventure contains unreachable scenes');
}
