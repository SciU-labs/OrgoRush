import type { GeneratedMolecule } from "./name-to-molecule.ts";

/** Called for a single-bonded oxygen next to C=O. A second acyl end,
 * competing heteroatom or peroxide bond is outside the simple acid/ester grammar. */
export function acylOxygenRole(graph: GeneratedMolecule, carbon: number, oxygen: number) {
  const atom = (id: number) => graph.atoms.find(a => a.id === id);
  const element = (id: number) => atom(id)?.element ?? "C";
  const neighbors = (id: number) => graph.bonds.flatMap(([a,b,order = 1]) =>
    a === id ? [{ id:b, order }] : b === id ? [{ id:a, order }] : []);
  const ns = neighbors(oxygen);
  if (atom(oxygen)?.charge || atom(carbon)?.charge || !ns.some(n => n.id === carbon)
    || !ns.every(n => n.order === 1 && element(n.id) === "C")) return null;
  const others = neighbors(carbon).filter(n => n.id !== oxygen);
  if (others.filter(n => element(n.id) === "O" && n.order === 2).length !== 1
    || others.some(n => element(n.id) !== "C" && n.order !== 2)) return null;
  if (ns.length === 1) return "carboxyl";
  const other = ns.find(n => n.id !== carbon);
  if (ns.length !== 2 || !other || neighbors(other.id).some(n => n.order === 2 && element(n.id) === "O")) return null;
  return "ester";
}
