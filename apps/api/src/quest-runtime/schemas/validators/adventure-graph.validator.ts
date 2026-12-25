import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

export function validateAdventureGraph(snapshot: AdventureSnapshot): void {
  const { scenesById, startScene } = buildSceneIndex(snapshot.scenes);
  const outgoingTransitions = buildAdjacencyList(snapshot.transitions, scenesById);
  validateTraversal(startScene, scenesById, outgoingTransitions);
}

function buildSceneIndex(scenes: Scene[]) {
  const scenesById = new Map<string, Scene>();

  let startScene: Scene | undefined;
  let endScene: Scene | undefined;

  for (const scene of scenes) {
    if (scenesById.has(scene.id)) throw new Error(`Duplicate scene id: ${scene.id}`);

    if (scene.sceneType === 'START') {
      if (startScene) throw Error(`Scene already exists: ${scene.sceneType}`);
      startScene = scene;
    }

    if (scene.sceneType === 'END') {
      if (endScene) throw Error(`Scene already exists: ${scene.sceneType}`);
      endScene = scene;
    }

    scenesById.set(scene.id, scene);
  }
  if (!startScene) throw new Error('START scene is missing');
  if (!endScene) throw new Error('END scene is missing');

  return { scenesById, startScene };
}

function buildAdjacencyList(transitions: Transition[], scenesById: Map<string, Scene>) {
  const transitionIds = new Set<string>();
  const outgoingTransitions = new Map<string, Transition[]>();

  for (const transition of transitions) {
    if (transitionIds.has(transition.id)) throw new Error(`Duplicate transition id: ${transition.id}`);
    const sourceScene = scenesById.get(transition.sourceSceneId);
    const targetScene = scenesById.get(transition.targetSceneId);
    if (!sourceScene) throw new Error(`Source scene not found: ${transition.sourceSceneId}`);
    if (!targetScene) throw new Error(`Target scene not found: ${transition.targetSceneId}`);
    if (transition.sourceSceneId === transition.targetSceneId) throw new Error(`Invalid transition to self`);
    if (targetScene.sceneType === 'START') throw new Error(`Invalid transition to Start`);
    if (sourceScene.sceneType === 'END') throw new Error(`Invalid transition from End`);
    transitionIds.add(transition.id);
    const outgoingTransition = outgoingTransitions.get(sourceScene.id) ?? [];
    outgoingTransition.push(transition);
    outgoingTransitions.set(sourceScene.id, outgoingTransition);
  }
  return outgoingTransitions;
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
