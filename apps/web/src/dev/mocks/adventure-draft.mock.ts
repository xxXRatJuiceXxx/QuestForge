import type { AdventureDraft } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

const sceneIds = {
  start: '10000000-0000-4000-8000-000000000001',
  forest: '10000000-0000-4000-8000-000000000002',
  castle: '10000000-0000-4000-8000-000000000003',
  throne: '10000000-0000-4000-8000-000000000004',
  end: '10000000-0000-4000-8000-000000000005',
} as const;

export const adventureDraftMock = {
  draftRevision: 1,

  scenes: [
    {
      id: sceneIds.start,
      name: 'Пробуждение',
      sceneType: 'START',
      description: 'Вы открываете глаза посреди незнакомого леса.',
      coordinateX: 0,
      coordinateY: 0,
    },
    {
      id: sceneIds.forest,
      name: 'Зачарованный лес',
      sceneType: 'SCENE',
      description:
        'Сквозь густые кроны деревьев пробиваются последние лучи солнца. ' +
        'Вдалеке слышится странный шёпот, а под ногами едва заметно светятся ' +
        'древние руны, оставленные неизвестной цивилизацией.',
      coordinateX: -180,
      coordinateY: 280,
    },
    {
      id: sceneIds.castle,
      name: 'Заброшенный замок',
      sceneType: 'SCENE',
      description: 'Перед вами возвышается разрушенная крепость. Ворота приоткрыты.',
      coordinateX: 180,
      coordinateY: 560,
    },
    {
      id: sceneIds.throne,
      name: 'Тронный зал последнего короля забытого королевства',
      sceneType: 'SCENE',
      description: null,
      coordinateX: 0,
      coordinateY: 840,
    },
    {
      id: sceneIds.end,
      name: 'Наследник престола',
      sceneType: 'END',
      description: 'Древнее пророчество исполнено. Королевство обрело нового правителя.',
      coordinateX: 0,
      coordinateY: 1120,
    },
  ],

  transitions: [
    {
      id: '20000000-0000-4000-8000-000000000001',
      sourceSceneId: sceneIds.start,
      targetSceneId: sceneIds.forest,
      description: 'Отправиться в лес',
    },
    {
      id: '20000000-0000-4000-8000-000000000002',
      sourceSceneId: sceneIds.forest,
      targetSceneId: sceneIds.castle,
      description: 'Следовать за светом',
    },
    {
      id: '20000000-0000-4000-8000-000000000003',
      sourceSceneId: sceneIds.castle,
      targetSceneId: sceneIds.throne,
      description: 'Войти в замок',
    },
    {
      id: '20000000-0000-4000-8000-000000000004',
      sourceSceneId: sceneIds.throne,
      targetSceneId: sceneIds.end,
      description: 'Занять престол',
    },
  ],
} satisfies AdventureDraft;
