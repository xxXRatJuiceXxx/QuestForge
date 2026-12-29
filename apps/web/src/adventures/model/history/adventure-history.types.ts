import type { AdventureNode, AdventureEdge, AdventureEdgeData, AdventureNodeData } from '@web/adventures/model/adventure-editor.types.ts';

import type { XYPosition } from '@xyflow/react';

interface NodePositionChange {
  nodeId: string;
  previousPosition: XYPosition;
  nextPosition: XYPosition;
}

interface MoveNodesCommand {
  type: 'MOVE_NODES';
  changes: NodePositionChange[];
}

export interface IndexedElement<T> {
  index: number;
  element: T;
}

interface DeleteElementsCommand {
  type: 'DELETE_ELEMENTS';
  nodes: IndexedElement<AdventureNode>[];
  edges: IndexedElement<AdventureEdge>[];
}

interface AddNodeCommand {
  type: 'ADD_NODE';
  node: AdventureNode;
}

interface UpdateNodeCommand {
  type: 'UPDATE_NODE';
  nodeId: string;
  previousData: AdventureNodeData;
  nextData: AdventureNodeData;
}

interface AddEdgeCommand {
  type: 'ADD_EDGE';
  edge: AdventureEdge;
}

interface UpdateEdgeCommand {
  type: 'UPDATE_EDGE';
  edgeId: string;
  previousData: AdventureEdgeData;
  nextData: AdventureEdgeData;
}

export type AdventureCommand = AddNodeCommand | MoveNodesCommand | DeleteElementsCommand | UpdateNodeCommand | AddEdgeCommand | UpdateEdgeCommand;

export interface AdventureGraph {
  readonly nodes: readonly AdventureNode[];
  readonly edges: readonly AdventureEdge[];
}

export interface AdventureHistoryState extends AdventureGraph {
  past: AdventureCommand[];
  future: AdventureCommand[];
}

export type AdventureHistoryAction = { type: 'EXECUTE'; command: AdventureCommand } | { type: 'UNDO' } | { type: 'REDO' } | { type: 'RESET'; graph: AdventureGraph };
