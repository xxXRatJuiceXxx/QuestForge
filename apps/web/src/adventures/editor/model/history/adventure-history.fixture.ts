import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { AdventureGraph } from '@web/adventures/editor/model/history/adventure-history.types.ts';

export function historyNode(id: string, sceneType: AdventureNode['data']['sceneType'] = 'SCENE', y = 0): AdventureNode {
  return {
    id,
    type: 'scene',
    deletable: sceneType !== 'START',
    position: { x: 0, y },
    data: { name: id, sceneType, description: null },
  };
}

export function createHistoryFixture() {
  const start = historyNode('start', 'START', 0);
  const forest = historyNode('forest', 'SCENE', 180);
  const cave = historyNode('cave', 'SCENE', 360);
  const end = historyNode('end', 'END', 540);
  const enter: AdventureEdge = { id: 'enter', type: 'transition', source: start.id, target: forest.id, data: { description: null } };
  const walk: AdventureEdge = { id: 'walk', type: 'transition', source: forest.id, target: cave.id, data: { description: 'Follow the path' } };
  const finish: AdventureEdge = { id: 'finish', type: 'transition', source: cave.id, target: end.id, data: { description: null } };
  const graph: AdventureGraph = { nodes: [start, forest, cave, end], edges: [enter, walk, finish] };
  return { graph, start, forest, cave, end, enter, walk, finish };
}
