import { type AdventureDraft, adventureDraftSchema } from '@questforge/adventure-core';
import { authenticatedRequest } from '@web/common/api/common/api.ts';

export async function getAdventureDraft(adventureId: string) {
  const response = await authenticatedRequest(`/adventures/${adventureId}/draft`, { method: 'GET' });
  return adventureDraftSchema.parse(response);
}

export async function saveAdventureDraft(adventureId: string, draft: AdventureDraft): Promise<AdventureDraft> {
  const response = await authenticatedRequest(`/adventures/${adventureId}/draft`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  });
  return adventureDraftSchema.parse(response);
}
