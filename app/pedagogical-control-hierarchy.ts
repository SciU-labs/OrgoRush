import type { ReasoningNameEvidence } from "./reasoning-name-fragments.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import { hasStereochemicalCorrespondence } from "./structural-derivation.ts";

/** Classification is based on the existing semantic kind and mapped evidence.
 * Unclassified evidence is deliberately retained as primary. */
export function classifyPedagogicalControl(control: ReasoningNameEvidence) {
  if (control.controlPresentation) return control.controlPresentation;
  const categories = {
    function: "functional-group", parent: "parent-structure", numbering: "numbering-evidence",
    substituent: "substituent", unsaturation: "structural-evidence", stereo: "stereochemical-evidence",
  } as const;
  return {category:categories[control.kind], level:"primary" as const};
}

/** Conservative rooted graph comparison; labels alone never prove equivalence. */
export function equivalentRootedControlRegions(graph:GeneratedMolecule,regions:readonly (readonly number[])[],parentIds:readonly number[]) {
  const parent=new Set(parentIds);
  const parts=regions.map(ids=>{
    const members=new Set(ids);
    if(!members.size || members.size!==ids.length || ids.some(id=>parent.has(id)))return null;
    const crossings=graph.bonds.filter(([a,b])=>members.has(a)!==members.has(b));
    if(crossings.length!==1 || crossings[0][3])return null;
    const [a,b]=crossings[0],outside=members.has(a)?b:a,root=members.has(a)?a:b;
    if(!parent.has(outside))return null;
    const atoms=graph.atoms.filter(atom=>members.has(atom.id));
    const bonds=graph.bonds.filter(([x,y])=>members.has(x)&&members.has(y));
    // Avoid asserting equivalence when a fragment's stereo depends on atoms
    // outside the independently compared region.
    if(atoms.length!==members.size || atoms.some(atom=>atom.tetrahedralParity) || bonds.some(bond=>bond[3]))return null;
    return {root,graph:{atoms,bonds,rings:(graph.rings??[]).filter(ring=>ring.atomIds.every(id=>members.has(id)))}};
  });
  const first=parts[0];
  return Boolean(first && parts.length>1 && parts.every(part=>part && hasStereochemicalCorrespondence(first.graph,part.graph,new Map([[first.root,part.root]]))));
}
