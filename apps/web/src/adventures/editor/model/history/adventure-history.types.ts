import type { AdventureNode, AdventureEdge, AdventureEdgeData, AdventureNodeData } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { EdgeChange, EdgeChangeset, NodeChange, NodeChangeset, XYPosition } from '@xyflow/react';

export interface NodePositionChange {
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

export interface DeleteElementsCommand {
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
  readonly nodes: AdventureNode[];
  readonly edges: AdventureEdge[];
}

export interface AdventureHistoryState extends AdventureGraph {
  past: AdventureCommand[];
  future: AdventureCommand[];
}

export type AdventureHistoryAction =
  | { type: 'EXECUTE'; command: AdventureCommand }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'RESET'; graph: AdventureGraph }
  | { type: 'DELETE_ELEMENTS'; nodes: readonly AdventureNode[]; edges: readonly AdventureEdge[] }
  | { type: 'APPLY_NODE_CHANGES'; changes: NodeChangeset<AdventureNode>; recordMove?: boolean }
  | { type: 'APPLY_EDGE_CHANGES'; changes: EdgeChangeset<AdventureEdge> }
  | { type: 'RECORD_MOVE'; command: MoveNodesCommand };

export type TransientNodeChange = Extract<NodeChange<AdventureNode>, { type: 'select' | 'dimensions' | 'position' }>;

export type TransientEdgeChange = Extract<EdgeChange<AdventureEdge>, { type: 'select' }>;
