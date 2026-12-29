import { BaseEdge, EdgeLabelRenderer, getBezierPath, useReactFlow, type EdgeProps } from '@xyflow/react';
import type { AdventureNode, AdventureEdge } from '@web/adventures/model/adventure-editor.types.ts';
import '@web/adventures/components/editor/transition-edge.css';
import { EditableText } from '@web/adventures/components/editor/EditableText.tsx';

export function TransitionEdge({ id, data, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, selected, style }: EdgeProps<AdventureEdge>) {
  const { updateEdgeData } = useReactFlow<AdventureNode, AdventureEdge>();
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const onChangeDescription = (description: string) => {
    updateEdgeData(id, { description: description || null });
  };

  return (
    <>
      <BaseEdge id={id} path={edgePath} markerEnd={markerEnd} style={style} />

      <EdgeLabelRenderer>
        <div
          className="transition-edge__label nodrag nopan"
          data-selected={selected}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
          }}
        >
          <EditableText value={data?.description ?? ''} onConfirm={onChangeDescription} placeholder={'Добавить действие'} />
        </div>
      </EdgeLabelRenderer>
    </>
  );
}
