import { useCallback, useReducer, useRef } from 'react';
import type { AdventureCommand, AdventureGraph, NodePositionChange } from '@web/adventures/editor/model/history/adventure-history.types.ts';
import { adventureHistoryReducer, createInitialHistoryState } from '@web/adventures/editor/model/history/adventure-history.reducer.ts';
import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import { EdgeChangeset, NodeChangeset, type OnDelete, type XYPosition } from '@xyflow/react';

export function useAdventureHistory(initialGraph: AdventureGraph) {
  const [state, dispatch] = useReducer(adventureHistoryReducer, initialGraph, createInitialHistoryState);

  const initialPositions = useRef<Map<string, XYPosition>>(new Map());

  const execute = useCallback((command: AdventureCommand) => {
    dispatch({ type: 'EXECUTE', command });
  }, []);

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'REDO' });
  }, []);

  const startMovingNodes = useCallback((nodes: readonly AdventureNode[]) => {
    initialPositions.current.clear();

    for (const node of nodes) {
      initialPositions.current.set(node.id, { ...node.position });
    }
  }, []);

  const finishMovingNodes = useCallback((nodes: readonly AdventureNode[]) => {
    const changes: NodePositionChange[] = [];
    for (const node of nodes) {
      const previousPosition = initialPositions.current.get(node.id);
      if (!previousPosition) continue;
      if (previousPosition.x === node.position.x && previousPosition.y === node.position.y) continue;
      changes.push({ nodeId: node.id, previousPosition, nextPosition: { ...node.position } });
    }
    initialPositions.current.clear();
    if (changes.length === 0) return;
    dispatch({ type: 'RECORD_MOVE', command: { type: 'MOVE_NODES', changes } });
  }, []);

  const onNodesChange = useCallback((changes: NodeChangeset<AdventureNode>) => {
    const transientChanges = changes.toArray().filter((change) => change.type === 'select' || change.type === 'dimensions' || change.type === 'position');
    if (transientChanges.length === 0) return;
    // React Flow also emits position changes for arrow keys, without a drag session.
    const recordMove = initialPositions.current.size === 0 && transientChanges.some((change) => change.type === 'position' && !change.dragging);
    dispatch({ type: 'APPLY_NODE_CHANGES', changes: new NodeChangeset<AdventureNode>(transientChanges), recordMove });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChangeset<AdventureEdge>) => {
    const transientChanges = changes.toArray().filter((change) => change.type === 'select');
    if (transientChanges.length === 0) return;
    dispatch({ type: 'APPLY_EDGE_CHANGES', changes: new EdgeChangeset<AdventureEdge>(transientChanges) });
  }, []);

  const onDelete = useCallback<OnDelete<AdventureNode, AdventureEdge>>(({ nodes, edges }) => {
    dispatch({ type: 'DELETE_ELEMENTS', nodes, edges });
  }, []);

  const resetHistory = useCallback((graph: AdventureGraph) => {
    initialPositions.current.clear();
    dispatch({ type: 'RESET', graph });
  }, []);

  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  return {
    nodes: state.nodes,
    edges: state.edges,
    execute,
    undo,
    redo,
    canUndo,
    canRedo,
    startMovingNodes,
    finishMovingNodes,
    onNodesChange,
    onEdgesChange,
    onDelete,
    resetHistory,
  };
}
