import type { Connection } from '@xyflow/react';
import type { AdventureNode, AdventureEdge } from '@web/adventures/editor/model/adventure-editor.types.ts';

export function isValidAdventureConnection(connection: Pick<Connection, 'source' | 'target'>, nodes: readonly AdventureNode[], edges: readonly AdventureEdge[]): boolean {
  const { source, target } = connection;
  if (source === target) return false;
  const sourceNode = nodes.find((node) => node.id === source);
  const targetNode = nodes.find((node) => node.id === target);
  if (!sourceNode || !targetNode) return false;
  if (sourceNode.data.sceneType === 'END') return false;
  if (targetNode.data.sceneType === 'START') return false;
  // A linear draft has at most one incoming and one outgoing transition per scene.
  if (edges.some((edge) => edge.source === source || edge.target === target)) return false;
  return !wouldCreateCycle(source, target, edges);
}

function wouldCreateCycle(source: string, target: string, edges: readonly AdventureEdge[]): boolean {
  const adjacencyList = buildAdjacencyList(edges);
  const visited = new Set<string>();
  const stack: string[] = [target];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) continue;
    if (current === source) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    const neighbors = adjacencyList.get(current) ?? [];
    stack.push(...neighbors);
  }
  return false;
}

function buildAdjacencyList(edges: readonly AdventureEdge[]): Map<string, string[]> {
  const adjacencyList = new Map<string, string[]>();
  for (const { source, target } of edges) {
    const neighbors = adjacencyList.get(source) ?? [];
    neighbors.push(target);
    adjacencyList.set(source, neighbors);
  }
  return adjacencyList;
}
