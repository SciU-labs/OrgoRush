import type { GeneratedMolecule } from "./name-to-molecule.ts";

/** Follow only C–C edges. Keep every boundary bond so an omitted heteroatom,
 * second attachment or ring closure cannot turn into a shorter alkyl name. */
export function attachedCarbonTopology(graph: GeneratedMolecule, root: number) {
  const carbons = new Set(graph.atoms.filter(a => (a.element ?? "C") === "C").map(a => a.id));
  if (!carbons.has(root)) return null;
  const adjacency = new Map<number, number[]>();
  for (const id of carbons) adjacency.set(id, []);
  for (const [a,b] of graph.bonds) {
    if (carbons.has(b)) adjacency.get(a)?.push(b);
    if (carbons.has(a)) adjacency.get(b)?.push(a);
  }
  const ids = new Set([root]);
  for (const id of ids) for (const next of adjacency.get(id)!) ids.add(next);
  const edges = graph.bonds.filter(([a,b]) => ids.has(a) && ids.has(b));
  const boundary = graph.bonds.filter(([a,b]) => ids.has(a) !== ids.has(b));
  const acyclic = edges.length === ids.size - 1;
  const saturated = edges.every(([, ,order = 1]) => order === 1);
  const degree = (id: number) => adjacency.get(id)!.length;
  const linearAlkyl = acyclic && saturated && degree(root) <= 1 && [...ids].every(id => degree(id) <= 2);
  const phenyl = ids.size === 6 && edges.length === 6 && [...ids].every(id => degree(id) === 2)
    && graph.rings?.some(r => r.kind === "aromatic" && new Set(r.atomIds).size === 6
      && r.atomIds.every(id => ids.has(id))) === true;
  const attachedOnlyTo = (id: number) => boundary.length === 1 && boundary.every(([a,b,order = 1]) =>
    order === 1 && (a === root && b === id || b === root && a === id));
  return { ids, acyclic, saturated, linearAlkyl, phenyl, attachedOnlyTo };
}
