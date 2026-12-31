import { describe, expect, it } from 'vitest';
import { createAdventureEdge, createAdventureNode, createInitialAdventureNodes } from '@web/adventures/editor/model/adventure.factory.ts';
import type { DraftScene } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

const scene: DraftScene = {
  id: 'a0000000-0000-4000-8000-000000000001',
  name: 'Forest',
  sceneType: 'SCENE',
  description: 'Find the path',
  coordinateX: 14.5,
  coordinateY: -60,
};

describe('adventure editor factories', () => {
  it.each([
    { sceneType: 'START', name: 'Начало приключения', deletable: false },
    { sceneType: 'SCENE', name: 'Новая сцена', deletable: true },
    { sceneType: 'END', name: 'Конец приключения', deletable: true },
  ] as const)('creates a $sceneType node with draft coordinates and default data', ({ sceneType, name, deletable }) => {
    const position = { x: -40.5, y: 30 };
    const node = createAdventureNode(sceneType, position);
    expect(node).toEqual({ id: expect.any(String), type: 'scene', deletable, position, data: { sceneType, name, description: null } });
    expect(createAdventureNode(sceneType, position).id).not.toBe(node.id);
  });

  it('creates an edge pointing from source to target with a distinct ID and null description', () => {
    const connection = { source: 'start', target: 'scene', sourceHandle: null, targetHandle: null };
    const edge = createAdventureEdge(connection);
    expect(edge).toEqual({ id: expect.any(String), type: 'transition', source: 'start', target: 'scene', data: { description: null } });
    expect(createAdventureEdge(connection).id).not.toBe(edge.id);
  });

  it('seeds an empty draft with a single protected START at the origin', () => {
    expect(createInitialAdventureNodes([])).toEqual([
      expect.objectContaining({ deletable: false, position: { x: 0, y: 0 }, data: expect.objectContaining({ sceneType: 'START' }) }),
    ]);
  });

  it('adds a START above existing scenes when a draft has none', () => {
    const [start, retained] = createInitialAdventureNodes([scene]);
    expect(start.data.sceneType).toBe('START');
    expect(start.position.y).toBeLessThan(scene.coordinateY);
    expect(retained).toMatchObject({ id: scene.id, data: { name: scene.name, description: scene.description }, position: { x: 14.5, y: -60 } });
  });

  it('reuses an existing START without inserting an extra node', () => {
    const nodes = createInitialAdventureNodes([{ ...scene, sceneType: 'START' }]);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ id: scene.id, deletable: false });
  });
});
