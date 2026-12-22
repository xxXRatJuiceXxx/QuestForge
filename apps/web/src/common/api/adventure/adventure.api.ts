import { authenticatedRequest } from '@web/common/api/common/api.ts';
import { adventureResponseSchema, adventuresResponseSchema, type CreateAdventureDto, type UpdateAdventureDto } from '@web/common/api/adventure/adventure.types.ts';

export async function getAdventures() {
  const response = await authenticatedRequest('/adventures', { method: 'GET' });
  return adventuresResponseSchema.parse(response);
}

export async function createAdventure(adventure: CreateAdventureDto) {
  const response = await authenticatedRequest('/adventures', {
    method: 'POST',
    body: JSON.stringify(adventure),
    headers: { 'Content-Type': 'application/json' },
  });
  return adventureResponseSchema.parse(response);
}

export async function updateAdventure(adventureId: string, adventure: UpdateAdventureDto) {
  const response = await authenticatedRequest(`/adventures/${adventureId}`, {
    method: 'PATCH',
    body: JSON.stringify(adventure),
    headers: { 'Content-Type': 'application/json' },
  });
  return adventureResponseSchema.parse(response);
}

export async function deleteAdventure(adventureId: string) {
  await authenticatedRequest(`/adventures/${adventureId}`, { method: 'DELETE' });
}

export async function getAdventureById(adventureId: string) {
  const response = await authenticatedRequest(`/adventures/${adventureId}`, { method: 'GET' });
  return adventureResponseSchema.parse(response);
}
