import type { AdventureCommand, AdventureGraph, IndexedElement } from '@web/adventures/editor/model/history/adventure-history.types.ts';

type CommandDirection = 'forward' | 'backward';

export function executeCommand(graph: AdventureGraph, command: AdventureCommand): AdventureGraph {
  return applyCommand(graph, command, 'forward');
}

export function undoCommand(graph: AdventureGraph, command: AdventureCommand): AdventureGraph {
  return applyCommand(graph, command, 'backward');
}
function applyCommand(graph: AdventureGraph, command: AdventureCommand, direction: CommandDirection): AdventureGraph {
  const isForward = direction === 'forward';

  switch (command.type) {
    case 'ADD_NODE':
      return { ...graph, nodes: isForward ? [...graph.nodes, command.node] : graph.nodes.filter((node) => node.id !== command.node.id) };
    case 'UPDATE_NODE': {
      const data = isForward ? command.nextData : command.previousData;
      return { ...graph, nodes: graph.nodes.map((node) => (node.id === command.nodeId ? { ...node, data } : node)) };
    }
    case 'MOVE_NODES': {
      const positionsByNodeId = new Map(command.changes.map((change) => [change.nodeId, isForward ? change.nextPosition : change.previousPosition]));
      const nodes = graph.nodes.map((node) => {
        const position = positionsByNodeId.get(node.id);
        return position ? { ...node, position } : node;
      });
      return { ...graph, nodes };
    }
    case 'ADD_EDGE':
      return { ...graph, edges: isForward ? [...graph.edges, command.edge] : graph.edges.filter((edge) => edge.id !== command.edge.id) };
    case 'UPDATE_EDGE': {
      const data = isForward ? command.nextData : command.previousData;
      return { ...graph, edges: graph.edges.map((edge) => (edge.id === command.edgeId ? { ...edge, data } : edge)) };
    }
    case 'DELETE_ELEMENTS': {
      if (isForward) {
        const nodeIds = new Set(command.nodes.map(({ element }) => element.id));
        const edgeIds = new Set(command.edges.map(({ element }) => element.id));
        return { ...graph, nodes: graph.nodes.filter((node) => !nodeIds.has(node.id)), edges: graph.edges.filter((edge) => !edgeIds.has(edge.id)) };
      }
      return { ...graph, nodes: restoreElements(graph.nodes, command.nodes), edges: restoreElements(graph.edges, command.edges) };
    }

    default: {
      throw new Error(`Unknown command: ${JSON.stringify(command)}`);
    }
  }
}

function restoreElements<T>(elements: readonly T[], deletedElements: readonly IndexedElement<T>[]): T[] {
  const deletedByIndex = new Map(deletedElements.map((item) => [item.index, item]));
  const result: T[] = [];
  const totalLength = elements.length + deletedElements.length;
  let currentIndex = 0;
  for (let index = 0; index < totalLength; index++) {
    const deletedElement = deletedByIndex.get(index);
    if (deletedElement) {
      result.push(deletedElement.element);
      continue;
    }
    result.push(elements[currentIndex]);
    currentIndex++;
  }

  return result;
}
