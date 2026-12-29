import type { Node, Edge } from '@xyflow/react';
import { type DraftScene, type DraftTransition, sceneTypeSchema } from '@web/common/api/adventure/draft/adventure-draft.types.ts';
import type { z } from 'zod';

export type SceneType = DraftScene['sceneType'];
export const draggableSceneTypeSchema = sceneTypeSchema.exclude(['START']);

export type DraggableSceneType = z.infer<typeof draggableSceneTypeSchema>;

export const sceneNames = {
  START: 'Начало приключения',
  SCENE: 'Новая сцена',
  END: 'Конец приключения',
} satisfies Record<SceneType, string>;

export type AdventureNodeData = Pick<DraftScene, 'name' | 'description' | 'sceneType'>;
export type AdventureEdgeData = Pick<DraftTransition, 'description'>;
export type AdventureNode = Node<AdventureNodeData, 'scene'>;
export type AdventureEdge = Edge<AdventureEdgeData>;
