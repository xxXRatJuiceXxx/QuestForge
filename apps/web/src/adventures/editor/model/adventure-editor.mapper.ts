import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { DraftScene, DraftTransition } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

export function sceneToNode(scene: DraftScene): AdventureNode {
  return {
    id: scene.id,
    type: 'scene',
    deletable: scene.sceneType !== 'START',
    position: { x: scene.coordinateX, y: scene.coordinateY },
    data: {
      name: scene.name,
      sceneType: scene.sceneType,
      description: scene.description,
    },
  };
}

export function transitionToEdge(transition: DraftTransition): AdventureEdge {
  return {
    id: transition.id,
    type: 'transition',
    source: transition.sourceSceneId,
    target: transition.targetSceneId,
    data: {
      description: transition.description,
    },
  };
}

export function nodeToScene(node: AdventureNode): DraftScene {
  return {
    id: node.id,
    name: node.data.name,
    sceneType: node.data.sceneType,
    description: node.data.description,
    coordinateX: node.position.x,
    coordinateY: node.position.y,
  };
}

export function edgeToTransition(edge: AdventureEdge): DraftTransition {
  return {
    id: edge.id,
    targetSceneId: edge.target,
    sourceSceneId: edge.source,
    description: edge.data?.description ?? null,
  };
}
