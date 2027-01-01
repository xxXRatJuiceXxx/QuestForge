export interface DiffResult<T> {
  toCreate: T[];
  toUpdate: T[];
  toDelete: string[];
}

export function hasChanges(diff: DiffResult<unknown>): boolean {
  return diff.toCreate.length > 0 || diff.toUpdate.length > 0 || diff.toDelete.length > 0;
}

export function calculateDiff<T extends { id: string }>(
  existingItems: readonly T[],
  incomingItems: readonly T[],
  hasChanged: (existingItem: T, incomingItem: T) => boolean,
): DiffResult<T> {
  const existingItemsById = new Map(existingItems.map((existingItem) => [existingItem.id, existingItem]));
  const toCreate: T[] = [];
  const toUpdate: T[] = [];

  for (const incomingItem of incomingItems) {
    const existingItem = existingItemsById.get(incomingItem.id);
    if (!existingItem) {
      toCreate.push(incomingItem);
      continue;
    }
    if (hasChanged(existingItem, incomingItem)) toUpdate.push(incomingItem);
    existingItemsById.delete(incomingItem.id);
  }

  return {
    toCreate,
    toUpdate,
    toDelete: [...existingItemsById.keys()],
  };
}
