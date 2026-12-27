import type { Scene } from '@api/quest-runtime/schemas/adventure-snapshot.schema.js';

export interface AdvanceSceneResult {
  scene: Scene;
  isCompleted: boolean;
}
