import { EdgeChangeset, NodeChangeset } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { AdventureCommand } from '@web/adventures/editor/model/history/adventure-history.types.ts';
import { adventureHistoryReducer as reduce, createInitialHistoryState } from '@web/adventures/editor/model/history/adventure-history.reducer.ts';
import { createHistoryFixture, historyNode } from '@web/adventures/editor/model/history/adventure-history.fixture.ts';

const addNode = (id: string): AdventureCommand => ({ type: 'ADD_NODE', node: historyNode(id) });

function createTwoStepHistory() {
  const { graph } = createHistoryFixture();
  const first = addNode('bridge');
  const second = addNode('gate');
  const afterFirst = reduce(createInitialHistoryState(graph), { type: 'EXECUTE', command: first });
  const afterSecond = reduce(afterFirst, { type: 'EXECUTE', command: second });
  return { graph, first, second, afterFirst, afterSecond };
}

describe('adventureHistoryReducer', () => {
  it('initializes the graph with empty history stacks', () => {
    const { graph } = createHistoryFixture();
    const state = createInitialHistoryState(graph);
    expect(state).toEqual({ ...graph, past: [], future: [] });
    expect(state.nodes).toBe(graph.nodes);
    expect(state.edges).toBe(graph.edges);
  });

  it('executes a command and records it in past', () => {
    const { graph } = createHistoryFixture();
    const initial = createInitialHistoryState(graph);
    const command = addNode('bridge');
    const result = reduce(initial, { type: 'EXECUTE', command });
    expect(result.nodes.map(({ id }) => id)).toEqual([...graph.nodes.map(({ id }) => id), 'bridge']);
    expect(result).toMatchObject({ past: [command], future: [] });
    expect(initial).toEqual({ ...graph, past: [], future: [] });
  });

  it('undoes the most recent command and moves it to future', () => {
    const { first, second, afterFirst, afterSecond } = createTwoStepHistory();
    const result = reduce(afterSecond, { type: 'UNDO' });
    expect(result).toEqual({ ...afterFirst, past: [first], future: [second] });
    expect(afterSecond.past).toEqual([first, second]);
  });

  it('redoes multiple commands in their original execution order', () => {
    const { first, second, afterFirst, afterSecond } = createTwoStepHistory();
    const undone = reduce(reduce(afterSecond, { type: 'UNDO' }), { type: 'UNDO' });
    const firstRedo = reduce(undone, { type: 'REDO' });
    expect(firstRedo).toEqual({ ...afterFirst, past: [first], future: [second] });
    expect(reduce(firstRedo, { type: 'REDO' })).toEqual(afterSecond);
  });

  it('clears future after executing a different command following undo', () => {
    const { first, afterSecond } = createTwoStepHistory();
    const undone = reduce(afterSecond, { type: 'UNDO' });
    const replacement = addNode('river');
    const result = reduce(undone, { type: 'EXECUTE', command: replacement });
    expect(result.past).toEqual([first, replacement]);
    expect(result.future).toEqual([]);
    expect(result.nodes.at(-1)?.id).toBe('river');
    expect(reduce(result, { type: 'REDO' })).toBe(result);
  });

  it('keeps only the latest 100 commands available to undo', () => {
    const { graph } = createHistoryFixture();
    const commands = Array.from({ length: 105 }, (_, index) => addNode('extra-' + index));
    let state = commands.reduce((current, command) => reduce(current, { type: 'EXECUTE', command }), createInitialHistoryState(graph));

    expect(state.past).toEqual(commands.slice(5));
    expect(state.nodes).toHaveLength(graph.nodes.length + 105);
    for (let count = 0; count < 105; count++) state = reduce(state, { type: 'UNDO' });
    expect(state.nodes.map(({ id }) => id)).toEqual([...graph.nodes.map(({ id }) => id), 'extra-0', 'extra-1', 'extra-2', 'extra-3', 'extra-4']);
    expect(state.past).toEqual([]);
    expect(state.future).toHaveLength(100);
  });

  it.each(['UNDO', 'REDO'] as const)('returns the original state for %s with an empty stack', (type) => {
    const { graph } = createHistoryFixture();
    const state = createInitialHistoryState(graph);
    expect(reduce(state, { type })).toBe(state);
  });

  it('resets the graph and both history stacks', () => {
    const { afterSecond } = createTwoStepHistory();
    const old = reduce(afterSecond, { type: 'UNDO' });
    const replacement = { nodes: [historyNode('new-start', 'START')], edges: [] };
    const reset = reduce(old, { type: 'RESET', graph: replacement });

    expect(old.past).toHaveLength(1);
    expect(old.future).toHaveLength(1);
    expect(reset).toEqual({ ...replacement, past: [], future: [] });
    expect(reset.nodes).toBe(replacement.nodes);
    expect(reset.edges).toBe(replacement.edges);
  });

  it('records an already applied move without rewriting node positions', () => {
    const { graph, forest } = createHistoryFixture();
    const initial = createInitialHistoryState(graph);
    const nextPosition = { x: 50, y: 120 };
    const moved = reduce(initial, {
      type: 'APPLY_NODE_CHANGES',
      changes: new NodeChangeset<AdventureNode>([{ type: 'position', id: forest.id, position: nextPosition, dragging: false }]),
    });
    const command = {
      type: 'MOVE_NODES',
      changes: [{ nodeId: forest.id, previousPosition: forest.position, nextPosition }],
    } satisfies AdventureCommand;

    const recorded = reduce(moved, { type: 'RECORD_MOVE', command });
    expect(recorded.nodes).toBe(moved.nodes);
    expect(recorded.past).toEqual([command]);
    const undone = reduce(recorded, { type: 'UNDO' });
    expect(undone.nodes[1].position).toEqual(forest.position);
    expect(reduce(undone, { type: 'REDO' }).nodes[1].position).toEqual(nextPosition);
  });

  it('ignores a recorded move with no changes', () => {
    const { graph } = createHistoryFixture();
    const initial = createInitialHistoryState(graph);
    expect(reduce(initial, { type: 'RECORD_MOVE', command: { type: 'MOVE_NODES', changes: [] } })).toBe(initial);
  });

  it('applies transient React Flow changes without modifying past or future', () => {
    const { afterSecond } = createTwoStepHistory();
    const state = reduce(afterSecond, { type: 'UNDO' });
    const { forest, walk } = createHistoryFixture();
    const position = { x: -12, y: 44 };
    const afterNodes = reduce(state, {
      type: 'APPLY_NODE_CHANGES',
      changes: new NodeChangeset<AdventureNode>([
        { type: 'select', id: forest.id, selected: true },
        { type: 'dimensions', id: forest.id, dimensions: { width: 250, height: 110 } },
        { type: 'position', id: forest.id, position, dragging: true },
      ]),
    });
    const afterEdges = reduce(afterNodes, {
      type: 'APPLY_EDGE_CHANGES',
      changes: new EdgeChangeset<AdventureEdge>([{ type: 'select', id: walk.id, selected: true }]),
    });

    expect(afterEdges.nodes[1]).toMatchObject({ selected: true, position, dragging: true, measured: { width: 250, height: 110 } });
    expect(afterEdges.edges[1].selected).toBe(true);
    expect(afterEdges.past).toBe(state.past);
    expect(afterEdges.future).toBe(state.future);
    expect(state.nodes[1].position).toEqual(forest.position);
  });
});
