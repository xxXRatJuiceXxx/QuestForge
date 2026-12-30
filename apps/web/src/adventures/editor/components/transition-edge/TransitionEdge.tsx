import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import type { AdventureEdge } from '@web/adventures/editor/model/adventure-editor.types.ts';
import '@web/adventures/editor/components/transition-edge/transition-edge.css';
import { EditableText } from '@web/adventures/editor/components/editable-text/EditableText.tsx';
import { useAdventureCommand } from '@web/adventures/editor/hooks/useAdventureCommand.ts';

export function TransitionEdge({ id, data, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, selected, style }: EdgeProps<AdventureEdge>) {
  const execute = useAdventureCommand();
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const onChangeDescription = (description: string) => {
    const previousData = data ?? { description: null };
    const nextDescription = description.trim() || null;
    if (previousData.description === nextDescription) return;
    execute({ type: 'UPDATE_EDGE', edgeId: id, previousData, nextData: { ...previousData, description: nextDescription } });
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
