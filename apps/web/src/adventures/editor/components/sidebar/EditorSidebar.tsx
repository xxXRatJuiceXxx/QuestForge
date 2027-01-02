import { BookOpen, Flag, GripVertical, type LucideIcon } from 'lucide-react';
import type { DragEvent } from 'react';
import type { DraggableSceneType } from '@web/adventures/editor/model/adventure-editor.types.ts';
import '@web/adventures/editor/components/sidebar/editor-sidebar.css';
import { SCENE_DRAG_MIME_TYPE } from '@web/adventures/editor/model/adventure-editor.constants.ts';

interface SidebarItem {
  type: DraggableSceneType;
  label: string;
  icon: LucideIcon;
}

const sidebarItems: SidebarItem[] = [
  {
    type: 'SCENE',
    label: 'Сцена',
    icon: BookOpen,
  },
  {
    type: 'END',
    label: 'Финал',
    icon: Flag,
  },
];

export function EditorSidebar({ onAddScene }: { onAddScene: (sceneType: DraggableSceneType) => void }) {
  const onDragStart = (event: DragEvent<HTMLButtonElement>, sceneType: DraggableSceneType) => {
    event.dataTransfer.setData(SCENE_DRAG_MIME_TYPE, sceneType);
    event.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside className="editor-sidebar">
      <h2 className="editor-sidebar__title">Элементы</h2>

      <p className="editor-sidebar__hint">Нажмите на элемент или перетащите его на холст.</p>

      <div className="editor-sidebar__items">
        {sidebarItems.map(({ type, label, icon: Icon }) => (
          <button
            key={type}
            type="button"
            className="editor-sidebar__item"
            aria-label={type === 'SCENE' ? 'Добавить сцену' : 'Добавить финал'}
            data-scene-type={type}
            draggable
            onClick={() => onAddScene(type)}
            onDragStart={(event) => onDragStart(event, type)}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
            <GripVertical size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="editor-sidebar__notice">Изменения сохраняются автоматически.</p>
    </aside>
  );
}
