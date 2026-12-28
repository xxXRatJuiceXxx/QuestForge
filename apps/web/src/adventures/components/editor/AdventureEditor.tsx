import type { AdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.types.ts';
import { ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState, BackgroundVariant, MarkerType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '@web/adventures/components/editor/adventure-editor.css';
import type { AdventureEdge, AdventureNode } from '@web/adventures/model/adventure-editor.types.ts';
import { sceneToNode, transitionToEdge } from '@web/adventures/model/adventure-editor.mapper.ts';
import { useMemo } from 'react';
import { SceneNode } from '@web/adventures/components/editor/SceneNode.tsx';

const nodeTypes = {
  scene: SceneNode,
};

const defaultEdgeOptions = { markerEnd: { type: MarkerType.ArrowClosed } };

interface AdventureEditorProps {
  adventureDraft: AdventureDraft;
}

export function AdventureEditor({ adventureDraft }: AdventureEditorProps) {
  const adventureNodes = useMemo(() => adventureDraft.scenes.map(sceneToNode), [adventureDraft.scenes]);
  const adventureEdges = useMemo(() => adventureDraft.transitions.map(transitionToEdge), [adventureDraft.transitions]);
  const [nodes, , onNodesChange] = useNodesState<AdventureNode>(adventureNodes);
  const [edges, , onEdgesChange] = useEdgesState<AdventureEdge>(adventureEdges);
  if (nodes.length === 0) {
    return <p className="adventure-editor__empty">Черновик пока пуст</p>;
  }

  return (
    <div className="adventure-editor">
      <ReactFlow
        nodeTypes={nodeTypes}
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodesConnectable={false}
        deleteKeyCode={null}
        forceColorMode="dark"
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
      >
        <Controls showInteractive={false} />
        <Background color="var(--line)" variant={BackgroundVariant.Dots} gap={24} size={1.5} />
        <MiniMap nodeColor="#777487" maskColor="#10111bb0" nodeStrokeWidth={3} />
      </ReactFlow>
    </div>
  );
}
