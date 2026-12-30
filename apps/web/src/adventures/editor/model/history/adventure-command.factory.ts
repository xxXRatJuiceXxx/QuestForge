import type { AdventureEdge, AdventureNode } from '@web/adventures/editor/model/adventure-editor.types.ts';
import type { AdventureGraph, DeleteElementsCommand, IndexedElement } from '@web/adventures/editor/model/history/adventure-history.types.ts';

export function createDeleteElementsCommand(
  graph: AdventureGraph,
  deletedNodes: readonly AdventureNode[],
  deletedEdges: readonly AdventureEdge[],
): DeleteElementsCommand | null {
  const nodes: IndexedElement<AdventureNode>[] = [];
  const edges: IndexedElement<AdventureEdge>[] = [];
  const requestedNodeIds = new Set(deletedNodes.map((node) => node.id));
  const deletedNodeIds = new Set<string>();
  const deletedEdgeIds = new Set(deletedEdges.map((edge) => edge.id));
  for (let i = 0; i < graph.nodes.length; i++) {
    const node = graph.nodes[i];
    if (!requestedNodeIds.has(node.id) || node.data.sceneType === 'START' || node.deletable === false) continue;
    deletedNodeIds.add(node.id);
    nodes.push({ index: i, element: node });
  }

  for (let i = 0; i < graph.edges.length; i++) {
    const edge = graph.edges[i];
    if (deletedEdgeIds.has(edge.id) || deletedNodeIds.has(edge.source) || deletedNodeIds.has(edge.target)) {
      edges.push({ index: i, element: edge });
    }
  }
  if (!nodes.length && !edges.length) return null;
  return {
    type: 'DELETE_ELEMENTS',
    nodes,
    edges,
  };
}
