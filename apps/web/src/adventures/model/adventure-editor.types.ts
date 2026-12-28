import type { Node, Edge } from '@xyflow/react';
import type { DraftScene, DraftTransition } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

export type AdventureNodeData = Pick<DraftScene, 'name' | 'description' | 'sceneType'>;
export type AdventureEdgeData = Pick<DraftTransition, 'description'>;
export type AdventureNode = Node<AdventureNodeData, 'scene'>;
export type AdventureEdge = Edge<AdventureEdgeData>;
