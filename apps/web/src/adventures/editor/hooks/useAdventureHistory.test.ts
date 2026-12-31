import { act, renderHook } from '@testing-library/react';
import { NodeChangeset } from '@xyflow/react';
import { describe, expect, it } from 'vitest';
import type { AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import { createHistoryFixture, historyNode } from '@web/adventures/editor/model/history/adventure-history.fixture.ts';
import { useAdventureHistory } from '@web/adventures/editor/hooks/useAdventureHistory.ts';

function positions(nodes: AdventureNode[], dragging: boolean) {
  return new NodeChangeset<AdventureNode>(nodes.map(({ id, position }) => ({ type: 'position', id, position, dragging })));
}

describe('useAdventureHistory', () => {
  it('records a drag of one scene only when it finishes', () => {
    const { graph, forest } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    const dragged = { ...forest, position: { x: 25, y: 170 } };

    act(() => result.current.startMovingNodes([forest]));
    act(() => result.current.onNodesChange(positions([dragged], true)));
    expect(result.current.nodes[1].position).toEqual(dragged.position);
    expect(result.current.canUndo).toBe(false);

    act(() => {
      result.current.onNodesChange(positions([dragged], false));
      result.current.finishMovingNodes([dragged]);
    });
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(result.current.nodes[1].position).toEqual(forest.position);
    expect(result.current.canUndo).toBe(false);
  });

  it('moves and restores a group with one undo and one redo', () => {
    const { graph, forest, cave } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    const dragged = [
      { ...forest, position: { x: 40, y: 220 } },
      { ...cave, position: { x: 40, y: 400 } },
    ];

    act(() => {
      result.current.startMovingNodes([forest, cave]);
      result.current.onNodesChange(positions(dragged, true));
      result.current.onNodesChange(positions(dragged, false));
      result.current.finishMovingNodes(dragged);
    });
    expect(result.current.nodes.slice(1, 3).map(({ position }) => position)).toEqual(dragged.map(({ position }) => position));
    act(() => result.current.undo());
    expect(result.current.nodes.slice(1, 3).map(({ position }) => position)).toEqual([forest.position, cave.position]);
    expect(result.current.canUndo).toBe(false);
    act(() => result.current.redo());
    expect(result.current.nodes.slice(1, 3).map(({ position }) => position)).toEqual(dragged.map(({ position }) => position));
    expect(result.current.canRedo).toBe(false);
  });

  it('does not record a drag that returns to the original position', () => {
    const { graph, forest } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    const dragged = { ...forest, position: { x: 30, y: 170 } };

    act(() => {
      result.current.startMovingNodes([forest]);
      result.current.onNodesChange(positions([dragged], true));
      result.current.onNodesChange(positions([forest], false));
      result.current.finishMovingNodes([forest]);
    });
    expect(result.current.nodes[1].position).toEqual(forest.position);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it('makes arrow-key moves undoable when React Flow emits no drag callbacks', () => {
    const { graph, forest } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    const moved = { ...forest, position: { x: 5, y: forest.position.y } };

    act(() => result.current.onNodesChange(positions([moved], false)));
    expect(result.current.nodes[1].position).toEqual(moved.position);
    expect(result.current.canUndo).toBe(true);
    act(() => result.current.undo());
    expect(result.current.nodes[1].position).toEqual(forest.position);
  });

  it('keeps canUndo and canRedo in sync with actions and branching history', () => {
    const { graph } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    expect(result.current).toMatchObject({ canUndo: false, canRedo: false });
    act(() => result.current.execute({ type: 'ADD_NODE', node: historyNode('bridge') }));
    expect(result.current).toMatchObject({ canUndo: true, canRedo: false });
    act(() => result.current.undo());
    expect(result.current).toMatchObject({ canUndo: false, canRedo: true });
    act(() => result.current.redo());
    expect(result.current).toMatchObject({ canUndo: true, canRedo: false });
    act(() => result.current.undo());
    act(() => result.current.execute({ type: 'ADD_NODE', node: historyNode('river') }));
    expect(result.current).toMatchObject({ canUndo: true, canRedo: false });
    expect(result.current.nodes.at(-1)?.id).toBe('river');
  });

  it('restores a deleted scene and its transitions, with a single undo for duplicate events', () => {
    const { graph, start, forest, cave, end, enter, finish } = createHistoryFixture();
    const { result } = renderHook(() => useAdventureHistory(graph));
    const deletion = { nodes: [forest], edges: [enter] };

    act(() => {
      result.current.onDelete(deletion);
      result.current.onDelete(deletion);
    });
    expect(result.current.nodes).toEqual([start, cave, end]);
    expect(result.current.edges).toEqual([finish]);
    act(() => result.current.undo());
    expect(result.current.nodes).toEqual(graph.nodes);
    expect(result.current.edges).toEqual(graph.edges);
    expect(result.current).toMatchObject({ canUndo: false, canRedo: true });
    act(() => result.current.redo());
    expect(result.current.nodes).toEqual([start, cave, end]);
    expect(result.current.edges).toEqual([finish]);
  });
});
