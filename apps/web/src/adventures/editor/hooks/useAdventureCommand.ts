import { createContext, useContext } from 'react';
import type { AdventureCommand } from '@web/adventures/editor/model/history/adventure-history.types.ts';

export const AdventureCommandContext = createContext<((command: AdventureCommand) => void) | null>(null);

export function useAdventureCommand() {
  const execute = useContext(AdventureCommandContext);
  if (!execute) throw new Error('useAdventureCommand must be used within AdventureCommandContext');
  return execute;
}
