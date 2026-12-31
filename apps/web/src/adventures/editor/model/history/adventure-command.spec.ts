import { describe, expect, it } from 'vitest';
import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import { executeCommand, undoCommand } from '@web/adventures/editor/model/history/adventure-command.ts';
import type { AdventureCommand, AdventureGraph } from '@web/adventures/editor/model/history/adventure-history.types.ts';

function createGraph(): AdventureGraph {
  const scenes = [
    { id: 'start', sceneType: 'START', name: 'Ворота' },
    { id: 'ford', sceneType: 'SCENE', name: 'Переправа' },
    { id: 'woods', sceneType: 'SCENE', name: 'Лес' },
    { id: 'tower', sceneType: 'SCENE', name: 'Башня' },
    { id: 'yard', sceneType: 'SCENE', name: 'Двор' },
    { id: 'end', sceneType: 'END', name: 'Замок' },
  ] as const;
  const nodes: AdventureNode[] = scenes.map(({ id, sceneType, name }, index) => ({
    id,
    type: 'scene',
    position: { x: 40, y: index * 200 },
    data: { sceneType, name, description: null },
  }));
  const edges: AdventureEdge[] = scenes.slice(0, -1).map(({ id: source }, index) => ({
    id: 'edge-' + index,
    type: 'transition',
    source,
    target: scenes[index + 1].id,
    data: { description: 'Вперёд' },
  }));
  return { nodes, edges };
}

function expectReversible(graph: AdventureGraph, command: AdventureCommand, expected: AdventureGraph) {
  const original = structuredClone(graph);
  const originalCommand = structuredClone(command);
  const updated = executeCommand(graph, command);

  expect(updated).toEqual(expected);
  expect(graph).toEqual(original);

  const changed = structuredClone(updated);
  const restored = undoCommand(updated, command);

  expect(restored).toEqual(original);
  expect(updated).toEqual(changed);
  expect(command).toEqual(originalCommand);
  expect(graph).toEqual(original);

  return { updated, restored };
}

describe('adventure commands', () => {
  it('appends a node and removes it on undo without mutating the graph', () => {
    const graph = createGraph();
    const node: AdventureNode = {
      id: 'bridge',
      type: 'scene',
      position: { x: -18.5, y: 120 },
      data: { sceneType: 'SCENE', name: 'Мост', description: null },
    };
    const { updated, restored } = expectReversible(graph, { type: 'ADD_NODE', node }, { ...graph, nodes: [...graph.nodes, node] });

    expect(updated.nodes[0]).toBe(graph.nodes[0]);
    expect(restored.nodes[0]).toBe(graph.nodes[0]);
    expect(updated.edges).toBe(graph.edges);
    expect(restored.edges).toBe(graph.edges);
  });

  it('moves multiple scenes together and restores their positions without changing other references', () => {
    const graph = createGraph();
    const fordPosition = { x: -30.5, y: 240 };
    const towerPosition = { x: 37, y: -4.25 };
    const { updated, restored } = expectReversible(
      graph,
      {
        type: 'MOVE_NODES',
        changes: [
          { nodeId: graph.nodes[3].id, previousPosition: graph.nodes[3].position, nextPosition: towerPosition },
          { nodeId: graph.nodes[1].id, previousPosition: graph.nodes[1].position, nextPosition: fordPosition },
        ],
      },
      {
        ...graph,
        nodes: [
          graph.nodes[0],
          { ...graph.nodes[1], position: fordPosition },
          graph.nodes[2],
          { ...graph.nodes[3], position: towerPosition },
          graph.nodes[4],
          graph.nodes[5],
        ],
      },
    );

    expect(updated.nodes[1].data).toBe(graph.nodes[1].data);
    expect(updated.nodes[2]).toBe(graph.nodes[2]);
    expect(restored.nodes[2]).toBe(graph.nodes[2]);
    expect(updated.edges).toBe(graph.edges);
    expect(restored.edges).toBe(graph.edges);
  });

  it('updates and restores a single node’s data without mutating its position or neighbours', () => {
    const graph = createGraph();
    const [start, ford, ...rest] = graph.nodes;
    const nextData = { ...ford.data, name: 'Каменный мост', description: 'Слева виднеется река' };
    const { updated, restored } = expectReversible(
      graph,
      { type: 'UPDATE_NODE', nodeId: ford.id, previousData: ford.data, nextData },
      { ...graph, nodes: [start, { ...ford, data: nextData }, ...rest] },
    );

    expect(updated.nodes[1].position).toBe(ford.position);
    expect(updated.nodes[0]).toBe(start);
    expect(restored.nodes[0]).toBe(start);
    expect(updated.edges).toBe(graph.edges);
  });

  it('appends an edge and removes it on undo without mutating the graph', () => {
    const original = createGraph();
    const graph = { ...original, edges: original.edges.slice(0, -1) };
    const edge: AdventureEdge = { id: 'new-exit', type: 'transition', source: 'yard', target: 'end', data: { description: 'К замку' } };
    const { updated, restored } = expectReversible(graph, { type: 'ADD_EDGE', edge }, { ...graph, edges: [...graph.edges, edge] });

    expect(updated.nodes).toBe(graph.nodes);
    expect(restored.nodes).toBe(graph.nodes);
    expect(updated.edges[0]).toBe(graph.edges[0]);
    expect(restored.edges[0]).toBe(graph.edges[0]);
  });

  it('updates and restores an edge label while preserving its endpoints and unaffected elements', () => {
    const graph = createGraph();
    const [first, second, ...rest] = graph.edges;
    const nextData = { description: null };
    const { updated, restored } = expectReversible(
      graph,
      { type: 'UPDATE_EDGE', edgeId: second.id, previousData: { description: 'Вперёд' }, nextData },
      { ...graph, edges: [first, { ...second, data: nextData }, ...rest] },
    );

    expect(updated.nodes).toBe(graph.nodes);
    expect(restored.nodes).toBe(graph.nodes);
    expect(updated.edges[0]).toBe(first);
    expect(restored.edges[0]).toBe(first);
  });

  it('deletes an edge from the middle and restores it at its original index', () => {
    const graph = createGraph();
    const [first, second, third, fourth, last] = graph.edges;
    const { updated, restored } = expectReversible(
      graph,
      { type: 'DELETE_ELEMENTS', nodes: [], edges: [{ index: 2, element: third }] },
      { ...graph, edges: [first, second, fourth, last] },
    );

    expect(updated.edges[2]).toBe(fourth);
    expect(restored.edges[2]).toBe(third);
    expect(restored.edges[3]).toBe(fourth);
  });

  it.each([false, true])('deletes multiple scenes and their edges and restores original indexes (shuffled: %s)', (shuffled) => {
    const graph = createGraph();
    const nodes = [
      { index: 2, element: graph.nodes[2] },
      { index: 3, element: graph.nodes[3] },
    ];
    const edges = [
      { index: 1, element: graph.edges[1] },
      { index: 2, element: graph.edges[2] },
      { index: 3, element: graph.edges[3] },
    ];
    const { updated, restored } = expectReversible(
      graph,
      { type: 'DELETE_ELEMENTS', nodes: shuffled ? [...nodes].reverse() : nodes, edges: shuffled ? [edges[2], edges[0], edges[1]] : edges },
      { nodes: [graph.nodes[0], graph.nodes[1], graph.nodes[4], graph.nodes[5]], edges: [graph.edges[0], graph.edges[4]] },
    );

    expect(updated.nodes[2]).toBe(graph.nodes[4]);
    expect(updated.edges[1]).toBe(graph.edges[4]);
    restored.nodes.forEach((node, index) => expect(node).toBe(graph.nodes[index]));
    restored.edges.forEach((edge, index) => expect(edge).toBe(graph.edges[index]));
  });

  it('reapplies the same command after undo and leaves the restored graph unchanged', () => {
    const graph = createGraph();
    const middleEdge = graph.edges[2];
    const command: AdventureCommand = { type: 'DELETE_ELEMENTS', nodes: [], edges: [{ index: 2, element: middleEdge }] };
    const expected = { ...graph, edges: [graph.edges[0], graph.edges[1], graph.edges[3], graph.edges[4]] };
    const { updated, restored } = expectReversible(graph, command, expected);
    const beforeRedo = structuredClone(restored);

    expect(executeCommand(restored, command)).toEqual(updated);
    expect(restored).toEqual(beforeRedo);
  });
});
