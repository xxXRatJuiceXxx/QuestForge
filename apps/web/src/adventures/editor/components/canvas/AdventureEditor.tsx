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

import { type DragEvent, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { SceneNode } from '@web/adventures/editor/components/scene-node/SceneNode.tsx';

import { createAdventureEdge, createAdventureGraph, createAdventureNode } from '@web/adventures/editor/model/adventure.factory.ts';

import { EditorSidebar } from '@web/adventures/editor/components/sidebar/EditorSidebar.tsx';

import { SCENE_DRAG_MIME_TYPE, SCENE_VERTICAL_STEP } from '@web/adventures/editor/model/adventure-editor.constants.ts';

import { isValidAdventureConnection } from '@web/adventures/editor/model/adventure-connection.validator.ts';
import { TransitionEdge } from '@web/adventures/editor/components/transition-edge/TransitionEdge.tsx';
import { useAdventureHistory } from '@web/adventures/editor/hooks/useAdventureHistory.ts';
import { AdventureCommandContext } from '@web/adventures/editor/hooks/useAdventureCommand.ts';
import { useAdventureEditorShortcuts } from '@web/adventures/editor/hooks/useAdventureEditorShortcuts.ts';
import { Redo2, Save, Undo2 } from 'lucide-react';
import { useAdventurePersistence } from '@web/adventures/editor/hooks/useAdventurePersistence.ts';
import { useAdventureDraftRecovery } from '@web/adventures/editor/hooks/useAdventureDraftRecovery.ts';
import { useAdventureLocalDraft } from '@web/adventures/editor/hooks/useAdventureLocalDraft.ts';
import { graphToDraft } from '@web/adventures/editor/model/adventure-editor.mapper.ts';
import { removeLocalDraft } from '@web/adventures/editor/model/adventure-draft.storage.ts';
import type { AdventureCommand } from '@web/adventures/editor/model/history/adventure-history.types.ts';

const nodeTypes = { scene: SceneNode };
const edgeTypes = { transition: TransitionEdge };

const defaultEdgeOptions = {
  markerEnd: { type: MarkerType.ArrowClosed },
};

const deleteKeys = ['Delete', 'Backspace'];

type ReloadStatus = 'idle' | 'loading' | 'error';

interface AdventureEditorProps {
  adventureDraft: AdventureDraft;
  adventureId: string;
  userId: string;
  reloadDraft: () => Promise<AdventureDraft>;
  persistenceEnabled?: boolean;
}

export function AdventureEditor(props: AdventureEditorProps) {
  return (
    <ReactFlowProvider>
      <AdventureEditorCanvas {...props} />
    </ReactFlowProvider>
  );
}

function AdventureEditorCanvas({ adventureDraft, adventureId, userId, reloadDraft, persistenceEnabled = true }: AdventureEditorProps) {
  const [saveRequestId, setSaveRequestId] = useState(0);
  const [reloadStatus, setReloadStatus] = useState<ReloadStatus>('idle');
  const [isRecoveryError, setIsRecoveryError] = useState(false);
  const recoveryTitleId = useId();
  const handledSaveRequestId = useRef(0);
  const initialGraph = useMemo(() => createAdventureGraph(adventureDraft), [adventureDraft]);
  const initialDraft = useMemo(() => graphToDraft(initialGraph, adventureDraft.draftRevision), [initialGraph, adventureDraft.draftRevision]);
  const { status, localDraft, dismissRecovery } = useAdventureDraftRecovery({ userId, adventureId, serverDraft: adventureDraft, enabled: persistenceEnabled });
  const isRecoveryPending = status !== 'none';
  const isReloading = reloadStatus === 'loading';
  const isEditorBlocked = isReloading || isRecoveryPending;
  const canPersist = persistenceEnabled && !isEditorBlocked;
  const { nodes, edges, execute, undo, redo, canUndo, canRedo, onNodesChange, onEdgesChange, onDelete, startMovingNodes, finishMovingNodes, resetHistory } =
    useAdventureHistory(initialGraph);
  const { currentDraft, save, isDirty, isSaving, isError, isConflict, resetPersistence } = useAdventurePersistence({
    adventureId,
    userId,
    initialDraft,
    graph: { nodes, edges },
    enabled: canPersist,
  });
  const { isLocalSaveError } = useAdventureLocalDraft({ userId, adventureId, currentDraft, isDirty, enabled: canPersist });
  const canSaveGraph = canPersist && isDirty && !isSaving && !isConflict;
  const requestSave = useCallback(() => {
    if (!canPersist || isConflict) return;
    setSaveRequestId((previous) => previous + 1);
  }, [canPersist, isConflict]);

  const handleSave = useCallback(() => {
    save().catch(() => {
      // Ошибка отображается через состояние мутации.
    });
  }, [save]);

  const resetEditor = (draft: AdventureDraft, serverDraft = draft) => {
    const serverGraph = createAdventureGraph(serverDraft);
    handledSaveRequestId.current = saveRequestId;
    resetHistory(draft === serverDraft ? serverGraph : createAdventureGraph(draft));
    resetPersistence(graphToDraft(serverGraph, serverDraft.draftRevision));
  };

  const handleRecovery = (choice: 'local' | 'server') => {
    if (!isRecoveryPending || !localDraft) return;
    if (choice === 'server' && !removeLocalDraft(userId, adventureId)) {
      setIsRecoveryError(true);
      return;
    }
    resetEditor(choice === 'local' ? localDraft.draft : adventureDraft, adventureDraft);
    dismissRecovery();
  };

  const handleReloadDraft = async () => {
    if (isEditorBlocked || !isConflict) return;
    const confirmed = window.confirm('Загрузить серверную версию? Все несохранённые изменения и история действий будут потеряны.');
    if (!confirmed) return;
    setReloadStatus('loading');
    try {
      const draft = await reloadDraft();
      removeLocalDraft(userId, adventureId);
      resetEditor(draft);
      setReloadStatus('idle');
    } catch {
      setReloadStatus('error');
    }
  };
  useEffect(() => {
    if (saveRequestId === handledSaveRequestId.current) return;
    if (isSaving) return;
    handledSaveRequestId.current = saveRequestId;
    if (!canSaveGraph) return;
    handleSave();
  }, [saveRequestId, isSaving, canSaveGraph, handleSave]);

  const onKeyDown = useAdventureEditorShortcuts({
    undo,
    redo,
    canUndo,
    canRedo,
    requestSave,
  });
  const { getZoom, screenToFlowPosition, setCenter } = useReactFlow();
  const executeEditorCommand = useCallback(
    (command: AdventureCommand) => {
      if (!isEditorBlocked) execute(command);
    },
    [execute, isEditorBlocked],
  );
  const addScene = useCallback(
    (sceneType: DraggableSceneType, position: XYPosition) => {
      const node = createAdventureNode(sceneType, position);
      executeEditorCommand({ type: 'ADD_NODE', node });
    },
    [executeEditorCommand],
  );

  const onAddScene = (sceneType: DraggableSceneType) => {
    if (isEditorBlocked) return;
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
      executeEditorCommand({ type: 'ADD_EDGE', edge: createAdventureEdge(connection) });
    },
    [nodes, edges, executeEditorCommand],
  );

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    if (isEditorBlocked) return;
    const sceneType = draggableSceneTypeSchema.safeParse(event.dataTransfer.getData(SCENE_DRAG_MIME_TYPE));
    if (!sceneType.success) return;
    event.preventDefault();
    addScene(sceneType.data, screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  };

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (isEditorBlocked || !event.dataTransfer.types.includes(SCENE_DRAG_MIME_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  return (
    <div className="adventure-editor-container">
      <div className="adventure-editor" tabIndex={0} onKeyDown={isEditorBlocked ? undefined : onKeyDown} inert={isEditorBlocked}>
        <EditorSidebar onAddScene={onAddScene} />
        <div className="adventure-editor__canvas">
          <AdventureCommandContext value={executeEditorCommand}>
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
              onDelete={isEditorBlocked ? undefined : onDelete}
              onNodeDragStart={(_, _node, draggedNodes) => startMovingNodes(draggedNodes)}
              onNodeDragStop={(_, _node, draggedNodes) => finishMovingNodes(draggedNodes)}
              deleteKeyCode={isEditorBlocked ? null : deleteKeys}
              nodesDraggable={!isEditorBlocked}
              nodesConnectable={!isEditorBlocked}
              elementsSelectable={!isEditorBlocked}
              fitView
            >
              <Controls showInteractive={false}>
                <ControlButton type="button" onClick={undo} disabled={isEditorBlocked || !canUndo} title="Отменить (Ctrl+Z)" aria-label="Отменить действие">
                  <Undo2 size={16} />
                </ControlButton>
                <ControlButton type="button" onClick={redo} disabled={isEditorBlocked || !canRedo} title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить действие">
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
        </div>
      </div>
      {isRecoveryPending ? (
        <div className="adventure-editor__recovery" role="dialog" aria-labelledby={recoveryTitleId} aria-describedby={recoveryTitleId + '-description'}>
          <strong id={recoveryTitleId}>Найдена локальная копия</strong>
          <p id={recoveryTitleId + '-description'}>
            {status === 'conflict'
              ? 'Серверная версия изменилась после создания локальной копии. Если восстановить локальную копию, следующее сохранение заменит текущий граф на сервере.'
              : 'Восстановите несохранённые изменения или продолжите работу с серверной копией.'}
          </p>
          {isRecoveryError && <p role="alert">Не удалось удалить локальную копию. Попробуйте ещё раз.</p>}
          <div className="adventure-editor__recovery-actions">
            <button type="button" onClick={() => handleRecovery('local')}>
              {status === 'conflict' ? 'Восстановить с заменой' : 'Восстановить локальную копию'}
            </button>
            <button type="button" onClick={() => handleRecovery('server')}>
              Использовать серверную копию
            </button>
          </div>
        </div>
      ) : isConflict ? (
        <div className="adventure-editor__conflict" role="alert">
          <strong>Конфликт версий</strong>
          <p>Приключение было изменено в другом окне. Ваши несохранённые изменения остались в редакторе.</p>
          {reloadStatus === 'error' && (
            <p className="adventure-editor__conflict-error">Не удалось загрузить серверную версию. Проверьте соединение и попробуйте снова.</p>
          )}
          <button type="button" disabled={isReloading} onClick={() => void handleReloadDraft()}>
            {isReloading ? 'Загрузка...' : 'Загрузить серверную версию'}
          </button>
        </div>
      ) : isError ? (
        <div className="adventure-editor__error" role="alert">
          Не удалось сохранить изменения. Попробуйте ещё раз.
        </div>
      ) : isLocalSaveError ? (
        <div className="adventure-editor__error" role="alert">
          Не удалось записать локальную копию. Сохраните изменения на сервере.
        </div>
      ) : null}
    </div>
  );
}
