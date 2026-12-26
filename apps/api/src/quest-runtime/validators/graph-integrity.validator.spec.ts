import { describe, expect, it } from 'vitest';
import { GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';
import { validateGraphIntegrity } from '@api/quest-runtime/validators/graph-integrity.validator.js';

const a = { id: 'a', sceneType: 'SCENE' } as const;
const b = { id: 'b', sceneType: 'SCENE' } as const;
const edge = { id: 'ab', sourceSceneId: 'a', targetSceneId: 'b' };

describe('validateGraphIntegrity', () => {
  it('accepts empty drafts and isolated scenes', () => {
    validateGraphIntegrity([], []);
    validateGraphIntegrity([a, b], []);
  });

  it('allows cycles between distinct scenes before publication', () => {
    validateGraphIntegrity([a, b], [edge, { id: 'ba', sourceSceneId: 'b', targetSceneId: 'a' }]);
  });

  it('allows multiple endings before publication', () => {
    validateGraphIntegrity(
      [
        { ...a, sceneType: 'END' },
        { ...b, sceneType: 'END' },
      ],
      [],
    );
  });

  it('rejects duplicate scene IDs and multiple starts', () => {
    expect(() => validateGraphIntegrity([a, a], [])).toThrow(GraphIntegrityError);
    const starts = [a, b].map((scene) => ({ ...scene, sceneType: 'START' as const }));
    expect(() => validateGraphIntegrity(starts, [])).toThrow(GraphIntegrityError);
  });

  it('rejects duplicate transition IDs', () => {
    expect(() => validateGraphIntegrity([a, b], [edge, edge])).toThrow(GraphIntegrityError);
  });

  it('rejects missing endpoints and self-loops', () => {
    expect(() => validateGraphIntegrity([a], [edge])).toThrow(GraphIntegrityError);
    expect(() => validateGraphIntegrity([b], [edge])).toThrow(GraphIntegrityError);
    expect(() => validateGraphIntegrity([a], [{ ...edge, targetSceneId: 'a' }])).toThrow(GraphIntegrityError);
  });
});
