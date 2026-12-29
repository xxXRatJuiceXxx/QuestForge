import type { AdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.types.ts';
import {
  addEdge,
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type IsValidConnection,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type XYPosition,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '@web/adventures/components/editor/adventure-editor.css';
import { type AdventureEdge, type AdventureNode, type DraggableSceneType, draggableSceneTypeSchema } from '@web/adventures/model/adventure-editor.types.ts';
import { transitionToEdge } from '@web/adventures/model/adventure-editor.mapper.ts';
import { type DragEvent, useCallback, useMemo } from 'react';
import { SceneNode } from '@web/adventures/components/editor/SceneNode.tsx';
import { createAdventureEdge, createAdventureNode, createInitialAdventureNodes } from '@web/adventures/model/adventure.factory.ts';
import { EditorSidebar } from '@web/adventures/components/editor/EditorSidebar.tsx';
import { SCENE_DRAG_MIME_TYPE, SCENE_VERTICAL_STEP } from '@web/adventures/model/adventure-editor.constants.ts';
import { isValidAdventureConnection } from '@web/adventures/model/adventure-connection.validator.ts';
import { TransitionEdge } from '@web/adventures/components/editor/TransitionEdge.tsx';

const nodeTypes = { scene: SceneNode };
const edgeTypes = { transition: TransitionEdge };
const defaultEdgeOptions = { markerEnd: { type: MarkerType.ArrowClosed } };
const deleteKeys = ['Delete', 'Backspace'];

interface AdventureEditorProps {
  adventureDraft: AdventureDraft;
}

export function AdventureEditor(props: AdventureEditorProps) {
  return (
    <ReactFlowProvider>
      <AdventureEditorCanvas {...props} />
    </ReactFlowProvider>
  );
}

function AdventureEditorCanvas({ adventureDraft }: AdventureEditorProps) {
  const adventureNodes = useMemo(() => createInitialAdventureNodes(adventureDraft.scenes), [adventureDraft.scenes]);
  const adventureEdges = useMemo(() => adventureDraft.transitions.map(transitionToEdge), [adventureDraft.transitions]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<AdventureEdge>(adventureEdges);
  const [nodes, setNodes, onNodesChange] = useNodesState<AdventureNode>(adventureNodes);
  const { getZoom, screenToFlowPosition, setCenter } = useReactFlow();

  const addScene = useCallback(
    (sceneType: DraggableSceneType, position: XYPosition) => {
      const newNode = createAdventureNode(sceneType, position);
      setNodes((previous) => [...previous, newNode]);
    },
    [setNodes],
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
      const newEdge = createAdventureEdge(connection);
      setEdges((previous) => (isValidAdventureConnection(connection, nodes, previous) ? addEdge(newEdge, previous) : previous));
    },
    [nodes, setEdges],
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
    <div className="adventure-editor">
      <EditorSidebar onAddScene={onAddScene} />
      <div className="adventure-editor__canvas">
        <ReactFlow<AdventureNode, AdventureEdge>
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          deleteKeyCode={deleteKeys}
          forceColorMode="dark"
          defaultEdgeOptions={defaultEdgeOptions}
          onDrop={onDrop}
          onDragOver={onDragOver}
          fitView
        >
          <Controls showInteractive={false} />
          <Background color="var(--line)" variant={BackgroundVariant.Dots} gap={24} size={1.5} />
          <MiniMap nodeColor="#777487" maskColor="#10111bb0" nodeStrokeWidth={3} />
        </ReactFlow>
      </div>
    </div>
  );
}
