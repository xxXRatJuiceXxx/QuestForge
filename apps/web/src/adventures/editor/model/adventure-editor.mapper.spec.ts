import type { DraftScene, DraftTransition } from '@questforge/adventure-core';
import { describe, expect, it } from 'vitest';
import { edgeToTransition, graphToDraft, nodeToScene, sceneToNode, transitionToEdge } from '@web/adventures/editor/model/adventure-editor.mapper.ts';

const scene: DraftScene = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Лесная тропа',
  sceneType: 'SCENE',
  description: 'Тропа ведёт к замку',
  coordinateX: 120,
  coordinateY: 240,
};
const transition: DraftTransition = {
  id: 'a0000000-0000-4000-8000-000000000003',
  sourceSceneId: scene.id,
  targetSceneId: 'a0000000-0000-4000-8000-000000000002',
  description: 'Идти к замку',
};

describe('adventure editor scene mapper', () => {
  it.each(['SCENE', 'START', 'END'] as const)('round-trips a %s scene', (sceneType) => {
    const draft: DraftScene = { ...scene, sceneType };
    expect(nodeToScene(sceneToNode(draft))).toEqual(draft);
  });

  it('preserves negative and fractional coordinates on the correct axes', () => {
    const draft: DraftScene = { ...scene, coordinateX: -75.375, coordinateY: 103.625 };
    const node = sceneToNode(draft);

    expect(node.position).toEqual({ x: -75.375, y: 103.625 });
    expect(nodeToScene(node)).toEqual(draft);
  });

  it.each([null, ''])('preserves the scene description %j', (description) => {
    const draft: DraftScene = { ...scene, description };
    expect(nodeToScene(sceneToNode(draft))).toEqual(draft);
  });
});

describe('adventure editor transition mapper', () => {
  it.each([transition.description, null, ''])('round-trips a transition with description %j', (description) => {
    const draft: DraftTransition = { ...transition, description };
    expect(edgeToTransition(transitionToEdge(draft))).toEqual(draft);
  });

  it('uses null for an edge without data', () => {
    const edge = { id: transition.id, source: transition.sourceSceneId, target: transition.targetSceneId };

    expect(edgeToTransition(edge)).toEqual({ ...transition, description: null });
  });

  it('maps source to source and target to target in both directions', () => {
    const edge = {
      id: transition.id,
      type: 'transition',
      source: transition.sourceSceneId,
      target: transition.targetSceneId,
      data: { description: transition.description },
    };

    expect(transitionToEdge(transition)).toEqual(edge);
    expect(edgeToTransition(edge)).toEqual(transition);
  });
});

describe('graphToDraft', () => {
  it('serializes the current graph and revision without React Flow state', () => {
    const movedScene = { ...scene, coordinateX: -18.5, coordinateY: 15 };
    const end = { ...scene, id: transition.targetSceneId, sceneType: 'END' } satisfies DraftScene;
    const node = { ...sceneToNode(movedScene), selected: true, dragging: true };
    const edge = { ...transitionToEdge(transition), data: undefined, selected: true };

    expect(graphToDraft({ nodes: [node, sceneToNode(end)], edges: [edge] }, 7)).toEqual({
      draftRevision: 7,
      scenes: [movedScene, end],
      transitions: [{ ...transition, description: null }],
    });
  });
});
