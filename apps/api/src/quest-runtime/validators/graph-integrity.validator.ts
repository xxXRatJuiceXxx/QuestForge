import { GraphIntegrityError } from '@api/quest-runtime/errors/graph-integrity.error.js';

interface GraphScene {
  id: string;
  sceneType: 'START' | 'SCENE' | 'END';
}

interface GraphTransition {
  id: string;
  sourceSceneId: string;
  targetSceneId: string;
}

export function validateGraphIntegrity(scenes: readonly GraphScene[], transitions: readonly GraphTransition[]): void {
  const sceneIds = new Set<string>();
  let hasStart = false;

  for (const scene of scenes) {
    if (sceneIds.has(scene.id)) throw new GraphIntegrityError(`Duplicate scene id: ${scene.id}`);
    sceneIds.add(scene.id);

    if (scene.sceneType === 'START') {
      if (hasStart) throw new GraphIntegrityError('Scene already exists: START');
      hasStart = true;
    }
  }

  const transitionIds = new Set<string>();
  for (const { id, sourceSceneId, targetSceneId } of transitions) {
    if (transitionIds.has(id)) throw new GraphIntegrityError(`Duplicate transition id: ${id}`);
    transitionIds.add(id);

    if (!sceneIds.has(sourceSceneId)) throw new GraphIntegrityError(`Source scene not found: ${sourceSceneId}`);
    if (!sceneIds.has(targetSceneId)) throw new GraphIntegrityError(`Target scene not found: ${targetSceneId}`);
    if (sourceSceneId === targetSceneId) throw new GraphIntegrityError('Invalid transition to self');
  }
}
