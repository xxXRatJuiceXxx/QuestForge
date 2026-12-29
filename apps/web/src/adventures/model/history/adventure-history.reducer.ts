import { executeCommand, undoCommand } from '@web/adventures/model/history/adventure-command.ts';
import type { AdventureGraph, AdventureHistoryAction, AdventureHistoryState } from '@web/adventures/model/history/adventure-history.types.ts';

const HISTORY_LIMIT = 100;

export function createInitialHistoryState(graph: AdventureGraph): AdventureHistoryState {
  return {
    nodes: graph.nodes,
    edges: graph.edges,
    past: [],
    future: [],
  };
}

export function adventureHistoryReducer(state: AdventureHistoryState, action: AdventureHistoryAction): AdventureHistoryState {
  switch (action.type) {
    case 'EXECUTE': {
      const graph = executeCommand(state, action.command);
      return { ...graph, past: [...state.past, action.command].slice(-HISTORY_LIMIT), future: [] };
    }

    case 'UNDO': {
      const command = state.past.at(-1);
      if (!command) return state;
      const graph = undoCommand(state, command);
      return { ...graph, past: state.past.slice(0, -1), future: [...state.future, command] };
    }

    case 'REDO': {
      const command = state.future.at(-1);
      if (!command) return state;
      const graph = executeCommand(state, command);
      return { ...graph, past: [...state.past, command], future: state.future.slice(0, -1) };
    }

    case 'RESET': {
      return createInitialHistoryState(action.graph);
    }
  }
}
