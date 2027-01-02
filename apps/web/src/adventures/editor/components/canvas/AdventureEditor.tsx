import type { AdventureDraft } from '@questforge/adventure-core';

import {
  Background,
  BackgroundVariant,
  type Connection,
  ControlButton,
  Controls,
  type IsValidConnection,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '@web/adventures/editor/components/canvas/adventure-editor.css';
import { type AdventureEdge, type AdventureNode, type DraggableSceneType, draggableSceneTypeSchema } from '@web/adventures/editor/model/adventure-editor.types.ts';
import { transitionToEdge } from '@web/adventures/editor/model/adventure-editor.mapper.ts';
import { type DragEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SceneNode } from '@web/adventures/editor/components/scene-node/SceneNode.tsx';
import { createAdventureEdge, createAdventureNode, createInitialAdventureNodes } from '@web/adventures/editor/model/adventure.factory.ts';
import { EditorSidebar } from '@web/adventures/editor/components/sidebar/EditorSidebar.tsx';
import { SCENE_DRAG_MIME_TYPE, SCENE_VERTICAL_STEP } from '@web/adventures/editor/model/adventure-editor.constants.ts';
import { isValidAdventureConnection } from '@web/adventures/editor/model/adventure-connection.validator.ts';
import { TransitionEdge } from '@web/adventures/editor/components/transition-edge/TransitionEdge.tsx';
import { useAdventureHistory } from '@web/adventures/editor/hooks/useAdventureHistory.ts';
import type { AdventureGraph } from '@web/adventures/editor/model/history/adventure-history.types.ts';
import { AdventureCommandContext } from '@web/adventures/editor/hooks/useAdventureCommand.ts';
import { useAdventureEditorShortcuts } from '@web/adventures/editor/hooks/useAdventureEditorShortcuts.ts';
import { Redo2, Save, Undo2 } from 'lucide-react';
import { useAdventurePersistence } from '@web/adventures/editor/hooks/useAdventurePersistence.ts';

const nodeTypes = { scene: SceneNode };
const edgeTypes = { transition: TransitionEdge };
const defaultEdgeOptions = { markerEnd: { type: MarkerType.ArrowClosed } };
const deleteKeys = ['Delete', 'Backspace'];

interface AdventureEditorProps {
  adventureDraft: AdventureDraft;
  adventureId: string;
  userId: string;
}

export function AdventureEditor(props: AdventureEditorProps) {
  return (
    <ReactFlowProvider>
      <AdventureEditorCanvas {...props} />
    </ReactFlowProvider>
  );
}

function AdventureEditorCanvas({ adventureDraft, adventureId, userId }: AdventureEditorProps) {
  const [saveRequestId, setSaveRequestId] = useState(0);
  const initialGraph = useMemo<AdventureGraph>(
    () => ({ nodes: createInitialAdventureNodes(adventureDraft.scenes), edges: adventureDraft.transitions.map(transitionToEdge) }),
    [adventureDraft.scenes, adventureDraft.transitions],
  );
  const { nodes, edges, execute, undo, redo, canUndo, canRedo, onNodesChange, onEdgesChange, onDelete, startMovingNodes, finishMovingNodes } =
    useAdventureHistory(initialGraph);
  const { save, isDirty, isSaving, isError } = useAdventurePersistence({
    adventureId,
    userId,
    initialDraft: adventureDraft,
    graph: { nodes, edges },
  });
  const handledSaveRequestId = useRef(0);
  const requestSave = useCallback(() => {
    setSaveRequestId((previous) => previous + 1);
  }, []);
  const handleSave = useCallback(() => {
    save().catch(() => {});
  }, [save]);

  useEffect(() => {
    if (saveRequestId === handledSaveRequestId.current) return;
    if (isSaving) return;
    handledSaveRequestId.current = saveRequestId;
    if (!isDirty) return;
    handleSave();
  }, [saveRequestId, isSaving, isDirty, handleSave]);

  const canSaveGraph = isDirty && !isSaving;

  const onKeyDown = useAdventureEditorShortcuts({
    undo,
    redo,
    canUndo,
    canRedo,
    requestSave,
  });
  const { getZoom, screenToFlowPosition, setCenter } = useReactFlow();
  const addScene = useCallback(
    (sceneType: DraggableSceneType, position: XYPosition) => {
      const node = createAdventureNode(sceneType, position);
      execute({ type: 'ADD_NODE', node });
    },
    [execute],
  );

  const onAddScene = (sceneType: DraggableSceneType) => {
    const lastNode = nodes.at(-1);
    const position = lastNode ? { x: lastNode.position.x, y: lastNode.position.y + SCENE_VERTICAL_STEP } : { x: 0, y: 0 };
    addScene(sceneType, position);
    const width = lastNode?.measured?.width ?? 280;
    void setCenter(position.x + width / 2, position.y + 55, { zoom: getZoom() });
  };

  const isValidConnection = useCallback<IsValidConnection<AdventureEdge>>((connection) => isValidAdventureConnection(connection, nodes, edges), [nodes, edges]);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!isValidAdventureConnection(connection, nodes, edges)) return;
      execute({ type: 'ADD_EDGE', edge: createAdventureEdge(connection) });
    },
    [nodes, edges, execute],
  );

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const sceneType = draggableSceneTypeSchema.safeParse(event.dataTransfer.getData(SCENE_DRAG_MIME_TYPE));
    if (!sceneType.success) return;
    event.preventDefault();
    addScene(sceneType.data, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(SCENE_DRAG_MIME_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  return (
    <div className="adventure-editor" tabIndex={0} onKeyDown={onKeyDown}>
      <EditorSidebar onAddScene={onAddScene} />
      <div className="adventure-editor__canvas">
        <AdventureCommandContext value={execute}>
          <ReactFlow<AdventureNode, AdventureEdge>
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            isValidConnection={isValidConnection}
            forceColorMode="dark"
            defaultEdgeOptions={defaultEdgeOptions}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDelete={onDelete}
            onNodeDragStart={(_, _node, draggedNodes) => startMovingNodes(draggedNodes)}
            onNodeDragStop={(_, _node, draggedNodes) => finishMovingNodes(draggedNodes)}
            deleteKeyCode={deleteKeys}
            fitView
          >
            <Controls showInteractive={false}>
              <ControlButton type="button" onClick={undo} disabled={!canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить действие">
                <Undo2 size={16} />
              </ControlButton>

              <ControlButton type="button" onClick={redo} disabled={!canRedo} title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить действие">
                <Redo2 size={16} />
              </ControlButton>
              <ControlButton type="button" onClick={requestSave} disabled={!canSaveGraph} title="Сохранить (Ctrl+S)" aria-label="Сохранить изменения">
                <Save size={16} />
              </ControlButton>
            </Controls>
            <Background color="var(--line)" variant={BackgroundVariant.Dots} gap={24} size={1.5} />
            <MiniMap nodeColor="#777487" maskColor="#10111bb0" nodeStrokeWidth={3} />
          </ReactFlow>
        </AdventureCommandContext>
        {isError && (
          <div className="adventure-editor__error" role="alert">
            Не удалось сохранить изменения
          </div>
        )}
      </div>
    </div>
  );
}
