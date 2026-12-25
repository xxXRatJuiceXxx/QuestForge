import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { adventureSnapshotSchema, sceneSchema, transitionSchema } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

const start = { id: randomUUID(), sceneType: 'START', name: 'Gate', description: null };
const scene = { id: randomUUID(), sceneType: 'SCENE', name: 'Forest', description: 'Follow the path' };
const end = { id: randomUUID(), sceneType: 'END', name: 'Castle', description: null };
const transition = { id: randomUUID(), sourceSceneId: start.id, targetSceneId: scene.id, description: 'Enter' };
const snapshot = {
  schemaVersion: 1,
  title: 'The journey',
  description: 'Find the castle',
  scenes: [start, scene, end],
  transitions: [transition, { id: randomUUID(), sourceSceneId: scene.id, targetSceneId: end.id, description: null }],
};

describe('adventureSnapshotSchema', () => {
  it('parses a v1 snapshot and trims text at each level', () => {
    const parsed = adventureSnapshotSchema.parse({
      ...snapshot,
      title: ' The journey ',
      description: ' Find the castle ',
      scenes: [start, { ...scene, name: ' Forest ', description: ' Follow the path ' }, end],
      transitions: [{ ...transition, description: ' Enter ' }, snapshot.transitions[1]],
    });

    expect(parsed).toEqual(snapshot);
  });

  it.each([
    ['schemaVersion', 2],
    ['schemaVersion', '1'],
    ['title', '  '],
    ['description', '  '],
    ['scenes', undefined],
    ['transitions', null],
  ] as const)('rejects invalid %s (%j)', (key, value) => {
    expect(adventureSnapshotSchema.safeParse({ ...snapshot, [key]: value }).success).toBe(false);
  });

  it('identifies invalid nested references by transition index and field', () => {
    const result = adventureSnapshotSchema.safeParse({ ...snapshot, transitions: [transition, { ...snapshot.transitions[1], targetSceneId: 'missing' }] });
    expect(result.error?.issues.map((issue) => issue.path)).toEqual([['transitions', 1, 'targetSceneId']]);
  });
});

describe('sceneSchema', () => {
  it.each([start, end])('accepts null or trimmed text for $sceneType but requires the description field', (boundary) => {
    expect(sceneSchema.parse(boundary).description).toBeNull();
    expect(sceneSchema.parse({ ...boundary, description: ' Welcome ' }).description).toBe('Welcome');
    expect(sceneSchema.safeParse({ ...boundary, description: undefined }).success).toBe(false);
    expect(sceneSchema.safeParse({ ...boundary, description: '  ' }).success).toBe(false);
  });

  it.each([{ id: 'invalid' }, { name: '  ' }, { sceneType: 'UNKNOWN' }, { description: null }, { description: '  ' }])('rejects invalid SCENE data %j', (overrides) => {
    expect(sceneSchema.safeParse({ ...scene, ...overrides }).success).toBe(false);
  });
});

describe('transitionSchema', () => {
  it.each(['id', 'sourceSceneId', 'targetSceneId'])('requires a UUID for %s', (key) => {
    expect(transitionSchema.safeParse({ ...transition, [key]: 'invalid' }).success).toBe(false);
  });

  it.each(['  ', undefined])('rejects a blank or missing description (%j)', (description) => {
    expect(transitionSchema.safeParse({ ...transition, description }).success).toBe(false);
  });
});
