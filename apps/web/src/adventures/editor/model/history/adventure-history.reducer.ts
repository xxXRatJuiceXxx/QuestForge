import { createDeleteElementsCommand } from '@web/adventures/editor/model/history/adventure-command.factory.ts';
import { executeCommand, undoCommand } from '@web/adventures/editor/model/history/adventure-command.ts';
import type {
  AdventureCommand,
  AdventureGraph,
  AdventureHistoryAction,
  AdventureHistoryState,
  NodePositionChange,
} from '@web/adventures/editor/model/history/adventure-history.types.ts';

const HISTORY_LIMIT = 100;

export function createInitialHistoryState(graph: AdventureGraph): AdventureHistoryState {
  return {
    nodes: graph.nodes,
    edges: graph.edges,
    past: [],
    future: [],
  };
}

function recordCommand(state: AdventureHistoryState, command: AdventureCommand): AdventureHistoryState {
  return {
    ...state,
    past: [...state.past, command].slice(-HISTORY_LIMIT),
    future: [],
  };
}

function executeAndRecord(state: AdventureHistoryState, command: AdventureCommand): AdventureHistoryState {
  return recordCommand({ ...state, ...executeCommand(state, command) }, command);
}

export function adventureHistoryReducer(state: AdventureHistoryState, action: AdventureHistoryAction): AdventureHistoryState {
  switch (action.type) {
    case 'EXECUTE': {
      return executeAndRecord(state, action.command);
    }

    case 'DELETE_ELEMENTS': {
      const command = createDeleteElementsCommand(state, action.nodes, action.edges);
      return command ? executeAndRecord(state, command) : state;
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

    case 'APPLY_NODE_CHANGES': {
      const nodes = action.changes.applyTo(state.nodes);
      const nextState = { ...state, nodes };
      if (!action.recordMove) return nextState;

      // By this point only non-structural changes have been applied, so node order is unchanged.
      const changes: NodePositionChange[] = [];
      for (let index = 0; index < nodes.length; index++) {
        const { id, position: nextPosition } = nodes[index];
        const { position: previousPosition } = state.nodes[index];
        if (previousPosition.x === nextPosition.x && previousPosition.y === nextPosition.y) continue;
        changes.push({ nodeId: id, previousPosition, nextPosition });
      }
      return changes.length > 0 ? recordCommand(nextState, { type: 'MOVE_NODES', changes }) : nextState;
    }

    case 'APPLY_EDGE_CHANGES': {
      return { ...state, edges: action.changes.applyTo(state.edges) };
    }
    case 'RECORD_MOVE': {
      if (action.command.changes.length === 0) return state;
      return recordCommand(state, action.command);
    }

    default: {
      throw new Error(`Unknown history action: ${JSON.stringify(action)}`);
    }
  }
}
