import type { AdventureNode, AdventureEdge } from '@web/adventures/model/adventure-editor.types.ts';
import { Handle, Position, useReactFlow, type NodeProps } from '@xyflow/react';
import { BookOpen, Flag, Play, type LucideIcon } from 'lucide-react';
import { EditableText } from '@web/adventures/components/editor/EditableText.tsx';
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

export function SceneNode({ id, data, selected }: NodeProps<AdventureNode>) {
  const { updateNodeData } = useReactFlow<AdventureNode, AdventureEdge>();

  const { label, icon: Icon } = sceneConfig[data.sceneType];
  const onChangeName = (name: string) => updateNodeData(id, { name });
  const onChangeDescription = (description: string) => updateNodeData(id, { description: description || null });

  return (
    <div className="scene-node" data-scene-type={data.sceneType} data-selected={selected}>
      {data.sceneType !== 'START' && <Handle type="target" position={Position.Top} />}
      <div className="scene-node__header">
        <Icon size={16} />
        <span>{label}</span>
      </div>
      <div className="scene-node__title nodrag nopan">
        <EditableText value={data.name} onConfirm={onChangeName} placeholder="Название сцены" required />
      </div>
      <div className="scene-node__description nodrag nopan nowheel">
        <EditableText value={data.description ?? ''} onConfirm={onChangeDescription} placeholder="Добавить описание..." multiline />
      </div>
      {data.sceneType !== 'END' && <Handle type="source" position={Position.Bottom} />}
    </div>
  );
}
