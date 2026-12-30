import { describe, expect, it } from 'vitest';
import { createDeleteElementsCommand } from '@web/adventures/editor/model/history/adventure-command.factory.ts';
import { createHistoryFixture, historyNode } from '@web/adventures/editor/model/history/adventure-history.fixture.ts';

describe('createDeleteElementsCommand', () => {
  it('creates a command for deleting one scene', () => {
    const { graph, forest } = createHistoryFixture();
    const command = createDeleteElementsCommand(graph, [forest], []);
    expect(command?.type).toBe('DELETE_ELEMENTS');
    expect(command?.nodes.map(({ element }) => element.id)).toEqual([forest.id]);
  });

  it('collects multiple scenes even if they are selected out of order', () => {
    const { graph, forest, cave } = createHistoryFixture();
    const command = createDeleteElementsCommand(graph, [cave, forest], []);
    expect(command?.nodes.map(({ element }) => element.id)).toEqual([forest.id, cave.id]);
  });

  it('cascades to both incoming and outgoing transitions and preserves unrelated ones', () => {
    const { graph, forest, enter, walk } = createHistoryFixture();
    const command = createDeleteElementsCommand(graph, [forest], []);
    expect(command?.edges.map(({ element }) => element.id)).toEqual([enter.id, walk.id]);
  });

  it('collects a separately deleted transition without deleting either node', () => {
    const { graph, walk } = createHistoryFixture();
    expect(createDeleteElementsCommand(graph, [], [walk])).toEqual({
      type: 'DELETE_ELEMENTS',
      nodes: [],
      edges: [{ index: 1, element: walk }],
    });
  });

  it('deduplicates explicitly selected elements and transitions shared with a cascade', () => {
    const { graph, forest, cave, walk, enter, finish } = createHistoryFixture();
    const command = createDeleteElementsCommand(graph, [forest, cave, forest], [walk, walk, finish]);
    expect(command?.nodes.map(({ element }) => element.id)).toEqual([forest.id, cave.id]);
    expect(command?.edges.map(({ element }) => element.id)).toEqual([enter.id, walk.id, finish.id]);
  });

  it('protects START based on the current graph even when the request makes it look deletable', () => {
    const { graph, start } = createHistoryFixture();
    const request = { ...start, deletable: true, data: { ...start.data, sceneType: 'SCENE' as const } };
    expect(createDeleteElementsCommand(graph, [request], [])).toBeNull();

    const withoutFlag = { ...graph, nodes: [{ ...start, deletable: true }, ...graph.nodes.slice(1)] };
    expect(createDeleteElementsCommand(withoutFlag, [request], [])).toBeNull();
  });

  it('returns null when the selection is empty or no longer exists in the graph', () => {
    const { graph } = createHistoryFixture();
    expect(createDeleteElementsCommand(graph, [], [])).toBeNull();
    expect(createDeleteElementsCommand(graph, [historyNode('missing')], [{ id: 'missing', source: 'start', target: 'end' }])).toBeNull();
  });

  it('stores original indexes and original element references for undo', () => {
    const { graph, cave, enter, walk, finish } = createHistoryFixture();
    const command = createDeleteElementsCommand(graph, [cave], [finish, enter]);
    expect(command).toEqual({
      type: 'DELETE_ELEMENTS',
      nodes: [{ index: 2, element: cave }],
      edges: [
        { index: 0, element: enter },
        { index: 1, element: walk },
        { index: 2, element: finish },
      ],
    });
    expect(command?.nodes[0].element).toBe(cave);
    expect(command?.edges[1].element).toBe(walk);
  });
});
