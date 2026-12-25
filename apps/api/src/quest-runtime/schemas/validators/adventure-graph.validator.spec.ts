import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AdventureSnapshot, Scene, Transition } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';
import { validateAdventureGraph } from '@api/quest-runtime/schemas/validators/adventure-graph.validator.js';

const start: Scene = { id: randomUUID(), name: 'Gate', sceneType: 'START', description: null };
const forest: Scene = { id: randomUUID(), name: 'Forest', sceneType: 'SCENE', description: 'Follow the path' };
const cave: Scene = { id: randomUUID(), name: 'Cave', sceneType: 'SCENE', description: 'Light a torch' };
const end: Scene = { id: randomUUID(), name: 'Castle', sceneType: 'END', description: null };

function edge(from: Scene, to: Scene): Transition {
  return { id: randomUUID(), sourceSceneId: from.id, targetSceneId: to.id, description: null };
}

function snapshot(scenes: Scene[], transitions: Transition[]): AdventureSnapshot {
  return { schemaVersion: 1, title: 'The journey', description: 'Find the castle', scenes, transitions };
}

describe('validateAdventureGraph', () => {
  it('accepts a direct path from START to END', () => {
    expect(() => validateAdventureGraph(snapshot([start, end], [edge(start, end)]))).not.toThrow();
  });

  it('follows edges independently of the order of both arrays', () => {
    const graph = snapshot([end, cave, start, forest], [edge(forest, cave), edge(cave, end), edge(start, forest)]);
    expect(() => validateAdventureGraph(graph)).not.toThrow();
  });

  it.each([
    { scenes: [end], error: 'START scene is missing' },
    { scenes: [start], error: 'END scene is missing' },
    { scenes: [start, { ...start, id: randomUUID() }, end], error: 'Scene already exists: START' },
    { scenes: [start, end, { ...end, id: randomUUID() }], error: 'Scene already exists: END' },
    { scenes: [start, forest, { ...cave, id: forest.id }, end], error: `Duplicate scene id: ${forest.id}` },
  ])('rejects invalid scene sets – $error', ({ scenes, error }) => {
    expect(() => validateAdventureGraph(snapshot(scenes, []))).toThrow(error);
  });

  it('rejects repeated transition IDs even when the endpoints differ', () => {
    const first = edge(start, forest);
    const second = { ...edge(forest, end), id: first.id };
    expect(() => validateAdventureGraph(snapshot([start, forest, end], [first, second]))).toThrow(`Duplicate transition id: ${first.id}`);
  });

  it.each([
    { transition: edge(cave, end), error: `Source scene not found: ${cave.id}` },
    { transition: edge(start, cave), error: `Target scene not found: ${cave.id}` },
    { transition: edge(forest, forest), error: 'Invalid transition to self' },
    { transition: edge(forest, start), error: 'Invalid transition to Start' },
    { transition: edge(end, forest), error: 'Invalid transition from End' },
  ])('rejects invalid edges – $error', ({ transition, error }) => {
    expect(() => validateAdventureGraph(snapshot([start, forest, end], [transition]))).toThrow(error);
  });

  it.each([
    { from: start, transitions: [], count: 0 },
    { from: forest, transitions: [edge(start, forest)], count: 0 },
    { from: start, transitions: [edge(start, forest), edge(start, end), edge(forest, end)], count: 2 },
    { from: forest, transitions: [edge(start, forest), edge(forest, end), edge(forest, end)], count: 2 },
  ])('rejects $count outgoing transitions from $from.sceneType', ({ from, transitions, count }) => {
    expect(() => validateAdventureGraph(snapshot([start, forest, end], transitions))).toThrow(
      `Scene ${from.id} must have exactly one outgoing transition, found ${count}`,
    );
  });

  it('detects a reachable cycle between distinct scenes', () => {
    const graph = snapshot([start, forest, cave, end], [edge(start, forest), edge(forest, cave), edge(cave, forest)]);
    expect(() => validateAdventureGraph(graph)).toThrow(`Cycle detected at scene: ${forest.id}`);
  });

  it('rejects disconnected scenes even when the main path reaches END', () => {
    const graph = snapshot([start, forest, cave, end], [edge(start, end), edge(forest, cave), edge(cave, end)]);
    expect(() => validateAdventureGraph(graph)).toThrow('Adventure contains unreachable scenes');
  });
});
