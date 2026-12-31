import type { AdventureNode, AdventureNodeData } from '@web/adventures/editor/model/adventure-editor.types.ts';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { BookOpen, Flag, Play, type LucideIcon } from 'lucide-react';
import { EditableText } from '@web/adventures/editor/components/editable-text/EditableText.tsx';
import '@web/adventures/editor/components/scene-node/scene-node.css';
import { useAdventureCommand } from '@web/adventures/editor/hooks/useAdventureCommand.ts';

interface SceneConfig {
  label: string;
  icon: LucideIcon;
}

const sceneConfig = {
  START: { label: 'Начало', icon: Play },
  SCENE: { label: 'Сцена', icon: BookOpen },
  END: { label: 'Финал', icon: Flag },
} satisfies Record<AdventureNode['data']['sceneType'], SceneConfig>;

type EditableSceneData = Partial<Pick<AdventureNodeData, 'name' | 'description'>>;

export function SceneNode({ id, data, selected }: NodeProps<AdventureNode>) {
  const execute = useAdventureCommand();
  const { label, icon: Icon } = sceneConfig[data.sceneType];

  const updateScene = (changes: EditableSceneData) => {
    const nextData = { ...data, ...changes };
    if (data.name === nextData.name && data.description === nextData.description) return;
    execute({ type: 'UPDATE_NODE', nodeId: id, previousData: data, nextData });
  };

  const onChangeName = (name: string) => updateScene({ name });
  const onChangeDescription = (description: string) => updateScene({ description: description || null });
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
