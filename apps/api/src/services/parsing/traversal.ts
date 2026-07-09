import type { FigmaNode } from './figma-types.js';

/**
 * Shared traversal and naming helpers for the parsing extractors.
 *
 * These utilities are used by color, typography, and spacing extractors
 * to walk the Figma node tree and normalize token names consistently.
 */

/**
 * Depth-first traversal of the Figma node tree.
 *
 * Skips invisible nodes (§11.4 — "görünmez/kullanılmayan katmanlar"
 * eliminated). Calls `visitor` for every visible node.
 */
export function traverseNodes(
  root: FigmaNode,
  visitor: (node: FigmaNode) => void,
): void {
  const stack: FigmaNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node.visible === false) continue;

    visitor(node);

    if (node.children) {
      // Push in reverse so left-to-right order is preserved in the visitor
      for (let i = node.children.length - 1; i >= 0; i--) {
        stack.push(node.children[i]!);
      }
    }
  }
}

/**
 * Collect all visible nodes into a flat array (depth-first order).
 *
 * Convenience wrapper around `traverseNodes` for extractors that need
 * to iterate multiple times or filter afterwards.
 */
export function collectVisibleNodes(root: FigmaNode): FigmaNode[] {
  const nodes: FigmaNode[] = [];
  traverseNodes(root, (n) => nodes.push(n));
  return nodes;
}

/**
 * Normalize a Figma style name into a token-friendly slug.
 *
 * Figma style names often use `/` path separators (e.g. `primary/500`)
 * and mixed case. This converts `primary/500` → `primary-500` and
 * strips leading/trailing whitespace.
 */
export function normalizeStyleName(name: string): string {
  return name
    .trim()
    .replace(/\//g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/**
 * Extract the last segment of a Figma style path as a short token name.
 *
 * e.g. `Brand/Primary/500` → `500`, `Colors/Error` → `error`.
 */
export function lastSegment(name: string): string {
  const segments = name.split('/');
  return (segments[segments.length - 1] ?? name).trim().toLowerCase();
}

/**
 * Count the total number of nodes in a tree (including invisible ones,
 * for meta.sourceNodeCount).
 */
export function countAllNodes(root: FigmaNode): number {
  let count = 0;
  function walk(node: FigmaNode): void {
    count++;
    if (node.children) for (const child of node.children) walk(child);
  }
  walk(root);
  return count;
}
