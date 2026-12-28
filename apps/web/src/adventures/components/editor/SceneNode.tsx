import type { AdventureNode } from '@web/adventures/model/adventure-editor.types.ts';
import { Handle, Position, type NodeProps } from '@xyflow/react';

export function SceneNode({ data, selected }: NodeProps<AdventureNode>) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        border: `2px solid ${selected ? 'yellowgreen' : 'green'}`,
      }}
    >
      {data.sceneType !== 'START' && <Handle type="target" position={Position.Top} />}
      <h3>{data.name}</h3>
      <span>{data.sceneType}</span>
      <p>{data.description}</p>
      {data.sceneType !== 'END' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
