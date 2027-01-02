import type { AdventureDraft, DraftScene } from '@questforge/adventure-core';
import type { Connection, XYPosition } from '@xyflow/react';
import { SCENE_VERTICAL_STEP } from '@web/adventures/editor/model/adventure-editor.constants.ts';
import { sceneToNode, transitionToEdge } from '@web/adventures/editor/model/adventure-editor.mapper.ts';
import { type AdventureEdge, type AdventureNode, type SceneType, sceneNames } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { AdventureGraph } from '@web/adventures/editor/model/history/adventure-history.types.ts';

export function createAdventureEdge(connection: Connection): AdventureEdge {
  return transitionToEdge({
    id: crypto.randomUUID(),
    sourceSceneId: connection.source,
    targetSceneId: connection.target,
    description: null,
  });
}

export function createAdventureNode(sceneType: SceneType, position: XYPosition): AdventureNode {
  return sceneToNode({
    id: crypto.randomUUID(),
    name: sceneNames[sceneType],
    sceneType,
    description: null,
    coordinateX: position.x,
    coordinateY: position.y,
  });
}

export function createInitialAdventureNodes(scenes: readonly DraftScene[]): AdventureNode[] {
  const nodes = scenes.map(sceneToNode);
  if (scenes.some(({ sceneType }) => sceneType === 'START')) return nodes;

  const firstScene = scenes.reduce<DraftScene | undefined>((topmost, scene) => (!topmost || scene.coordinateY < topmost.coordinateY ? scene : topmost), undefined);
  const position = firstScene ? { x: firstScene.coordinateX, y: firstScene.coordinateY - SCENE_VERTICAL_STEP } : { x: 0, y: 0 };
  return [createAdventureNode('START', position), ...nodes];
}

export function createAdventureGraph(draft: AdventureDraft): AdventureGraph {
  return { nodes: createInitialAdventureNodes(draft.scenes), edges: draft.transitions.map(transitionToEdge) };
}
