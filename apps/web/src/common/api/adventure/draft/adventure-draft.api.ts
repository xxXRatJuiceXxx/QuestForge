import { authenticatedRequest } from '@web/common/api/common/api.ts';
import { adventureDraftSchema } from '@web/common/api/adventure/draft/adventure-draft.types.ts';

export async function getAdventureDraft(adventureId: string) {
  const response = await authenticatedRequest(`/adventures/${adventureId}/draft`, { method: 'GET' });
  return adventureDraftSchema.parse(response);
}
