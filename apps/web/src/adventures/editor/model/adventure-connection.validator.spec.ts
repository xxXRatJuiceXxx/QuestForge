import { describe, expect, it } from 'vitest';
import { isValidAdventureConnection } from '@web/adventures/editor/model/adventure-connection.validator.ts';
import { sceneToNode } from '@web/adventures/editor/model/adventure-editor.mapper.ts';
import type { AdventureEdge } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { DraftScene } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

function node(id: string, sceneType: DraftScene['sceneType']) {
  return sceneToNode({ id, sceneType, name: id, description: null, coordinateX: 0, coordinateY: 0 });
}

function edge(source: string, target: string): AdventureEdge {
  return { id: source + '-' + target, source, target };
}

const nodes = [node('start', 'START'), node('a', 'SCENE'), node('b', 'SCENE'), node('c', 'SCENE'), node('end', 'END')];

describe('isValidAdventureConnection', () => {
  it('connects the next scene in a linear chain and allows an edge into END', () => {
    expect(isValidAdventureConnection(edge('a', 'b'), nodes, [edge('start', 'a')])).toBe(true);
    expect(isValidAdventureConnection(edge('b', 'end'), nodes, [edge('start', 'a'), edge('a', 'b')])).toBe(true);
  });

  it.each([
    { label: 'a self-loop', connection: edge('a', 'a') },
    { label: 'a missing source', connection: edge('missing', 'a') },
    { label: 'a missing target', connection: edge('a', 'missing') },
    { label: 'an edge leaving END', connection: edge('end', 'a') },
    { label: 'an edge entering START', connection: edge('a', 'start') },
  ])('rejects $label', ({ connection }) => {
    expect(isValidAdventureConnection(connection, nodes, [])).toBe(false);
  });

  it.each([
    { label: 'an existing edge', connection: edge('a', 'b') },
    { label: 'a second outgoing edge', connection: edge('a', 'c') },
    { label: 'a second incoming edge', connection: edge('c', 'b') },
  ])('rejects $label', ({ connection }) => {
    expect(isValidAdventureConnection(connection, nodes, [edge('a', 'b')])).toBe(false);
  });

  it('rejects direct and multi-hop cycles even with free incoming and outgoing slots', () => {
    expect(isValidAdventureConnection(edge('b', 'a'), nodes, [edge('a', 'b')])).toBe(false);
    expect(isValidAdventureConnection(edge('c', 'a'), nodes, [edge('a', 'b'), edge('b', 'c')])).toBe(false);
  });
});
