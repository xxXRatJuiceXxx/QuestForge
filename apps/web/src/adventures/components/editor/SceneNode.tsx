import type { AdventureNode } from '@web/adventures/model/adventure-editor.types.ts';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { BookOpen, Flag, Play, type LucideIcon } from 'lucide-react';
import '@web/adventures/components/editor/scene-node.css';

interface SceneConfig {
  label: string;
  icon: LucideIcon;
}

const sceneConfig = {
  START: { label: 'Начало', icon: Play },
  SCENE: { label: 'Сцена', icon: BookOpen },
  END: { label: 'Финал', icon: Flag },
} satisfies Record<AdventureNode['data']['sceneType'], SceneConfig>;

export function SceneNode({ data, selected }: NodeProps<AdventureNode>) {
  const { label, icon: Icon } = sceneConfig[data.sceneType];
  return (
    <div className="scene-node" data-scene-type={data.sceneType} data-selected={selected}>
      {data.sceneType !== 'START' && <Handle type="target" position={Position.Top} />}
      <div className="scene-node__header">
        <Icon size={16} />
        <span>{label}</span>
      </div>
      <h3 className="scene-node__title">{data.name}</h3>
      {data.description && <p className="scene-node__description">{data.description}</p>}
      {data.sceneType !== 'END' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
