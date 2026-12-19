import type { ReadonlyStereoMolecule } from "./double-bond-stereochemistry.ts";

type InputAtom = Omit<ReadonlyStereoMolecule["atoms"][number],"element"> & {
  element?: ReadonlyStereoMolecule["atoms"][number]["element"] | "H";
  isotope?: number;
};
type InputGraph = Omit<ReadonlyStereoMolecule,"atoms"> & { atoms: readonly InputAtom[] };
export type CipComparisonEvidence = ReturnType<typeof compareAcyclicLigands>;

export type CipRoot = { center: number; otherEnd?: number };
type Origin = "real" | "implicit-H" | "duplicate" | "ring-duplicate";
type Occurrence = { z: number; origin: Origin; atom: number | null; path: number[] };
type Block = Occurrence[];
type Layers = Block[][];
type Tree = { layers: Layers; identity: string };
type Limits = { depth: number; occurrences: number };
type Stop = "resource-limit" | "unsupported-rule" | "unresolved";
export type AcyclicPriority = {
  kind: "priority"; rule: "P-92.2.1"; higher: 0 | 1; occurrences: number; depth: number; block: number; position: number;
  layers: [Layers, Layers]; duplicates: boolean;
};
type Outcome = AcyclicPriority | { kind: "equal" } | { kind: Stop; reason: string };
const chemistry: Record<string, [number, number]> = {
  H:[1,1], C:[6,4], N:[7,3], O:[8,2], F:[9,1], S:[16,2], Cl:[17,1], Br:[35,1], I:[53,1]
};

// Compare sibling blocks separately, padding empty positions by atomic number zero.
function difference(a: Layers, b: Layers) {
  for (let level = 0; level < Math.max(a.length,b.length); level++) {
    const left = a[level] ?? [], right = b[level] ?? [];
    for (let block = 0; block < Math.max(left.length,right.length); block++) {
      const x = left[block] ?? [], y = right[block] ?? [];
      for (let position = 0; position < Math.max(x.length,y.length); position++) {
        const delta = (x[position]?.z ?? 0) - (y[position]?.z ?? 0);
        if (delta) return {depth:level+1,block,position,delta};
      }
    }
  }
}

class ExplorationStop extends Error {
  kind: Stop;
  constructor(kind: Stop, reason: string) { super(reason); this.kind = kind; }
}

/** Local occurrence paths retain their physical source. A multiple bond creates terminal
 * copies on both sides. Only real steps in a path can become canvas targets. */
export function compareAcyclicLigands(graph: InputGraph, root: CipRoot,
  roots: readonly [number|null, number|null], limits: Limits = {depth:48, occurrences:1024}) {
  return compareLigands(graph,root,roots,limits);
}

/** Certify an exocyclic double bond on a single carbon ring. The two
 * alkene ends are compared separately; ring paths close at their own root. */
export function exocyclicCarbocyclicAlkene(graph: InputGraph, a: number, b: number) {
  const atoms = new Map(graph.atoms.map(atom => [atom.id, atom]));
  if (atoms.size !== graph.atoms.length || graph.bonds.length !== atoms.size
    || (atoms.get(a)?.element ?? "C") !== "C" || (atoms.get(b)?.element ?? "C") !== "C"
    || graph.rings?.some(ring => ring.kind === "aromatic")) return;
  const neighbors = new Map([...atoms.keys()].map(id => [id, new Map<number,number>()]));
  for (const [x,y,order=1] of graph.bonds) {
    const left=neighbors.get(x), right=neighbors.get(y);
    if (!left || !right || x===y || left.has(y)) return;
    left.set(y,order); right.set(x,order);
  }
  if (neighbors.get(a)?.get(b)!==2) return;
  for (const atom of atoms.values()) {
    if (atom.charge || atom.isotope || !["C","O","F","Cl","Br","I"].includes(atom.element ?? "C")) return;
  }
  const seen=new Set<number>(), pending=[a];
  while (pending.length) {
    const id=pending.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of neighbors.get(id)!.keys()) if (!seen.has(next)) pending.push(next);
  }
  if (seen.size!==atoms.size) return;
  // Peeling terminal atoms leaves the unique cycle of a connected unicyclic graph.
  const degree=new Map([...neighbors].map(([id,edges])=>[id,edges.size]));
  const leaves=[...degree].filter(([,n])=>n===1).map(([id])=>id);
  while (leaves.length) {
    const id=leaves.pop()!;
    if (degree.get(id)!==1) continue;
    degree.set(id,0);
    for (const next of neighbors.get(id)!.keys()) {
      const n=degree.get(next)!;
      if (n>0) { degree.set(next,n-1); if (n===2) leaves.push(next); }
    }
  }
  const ring=new Set([...degree].filter(([,n])=>n===2).map(([id])=>id));
  if (ring.size<3 || ring.has(a)===ring.has(b)) return;
  for (const id of ring) {
    if ((atoms.get(id)?.element ?? "C")!=="C") return;
    for (const [next,order] of neighbors.get(id)!) if (ring.has(next) && order!==1) return;
  }
  return {ring, compare: (center: number, otherEnd: number, roots: readonly [number|null,number|null],
    limits: Limits={depth:48,occurrences:1024}) => {
    if (!((center===a && otherEnd===b) || (center===b && otherEnd===a))) return undefined;
    return compareLigands(graph,{center,otherEnd},roots,limits,true);
  }};
}

/** Certify a connected, neutral, saturated monocycle from the bonds. Removing
 * the center must leave exactly two of its neighbors in the same component. */
export function monocyclicTetrahedralLigands(graph: InputGraph, center: number) {
  const atoms = new Map(graph.atoms.map(atom=>[atom.id,atom]));
  if (atoms.size!==graph.atoms.length || graph.bonds.length!==atoms.size
    || (atoms.get(center)?.element ?? "C")!=="C" || graph.rings?.some(r=>r.kind==="aromatic")) return;
  const neighbors = new Map([...atoms.keys()].map(id=>[id,new Set<number>()]));
  for (const [a,b,order=1,stereo] of graph.bonds) {
    const left=neighbors.get(a), right=neighbors.get(b);
    if (!left || !right || a===b || left.has(b) || order!==1 || stereo) return;
    left.add(b);
    right.add(a);
  }
  const attached=neighbors.get(center);
  if (!attached || attached.size<3 || attached.size>4) return;
  for (const [id,atom] of atoms) {
    const element=atom.element ?? "C", degree=neighbors.get(id)!.size;
    if (atom.charge || atom.isotope || (element==="C"
      ? degree>4 : !["O","F","Cl","Br","I"].includes(element) || degree!==1)) return;
  }
  const visited=new Set([center]);
  const joined:number[][]=[];
  for (const first of attached) {
    if (visited.has(first)) continue;
    const component=[first], roots:number[]=[];
    visited.add(first);
    for (let i=0;i<component.length;i++) {
      const id=component[i];
      if (attached.has(id)) roots.push(id);
      for (const next of neighbors.get(id)!) if (!visited.has(next)) {
        visited.add(next);
        component.push(next);
      }
    }
    if (roots.length>1) joined.push(roots);
  }
  if (visited.size!==atoms.size || joined.length!==1 || joined[0].length!==2) return;
  const ringRoots=joined[0] as [number,number];
  const roots=[...attached,...(attached.size===3?[null]:[])];
  return { roots, ringRoots, compare: (pair:readonly [number|null,number|null], limits:Limits={depth:48,occurrences:1024}) =>
    compareLigands(graph,{center},pair,limits,true) };
}

function compareLigands(graph: InputGraph, root: CipRoot, roots: readonly [number|null,number|null],
  limits: Limits, allowRingClosure = false) {
  const ringClosurePaths: [number[][],number[][]] = [[],[]];
  let occurrences = 0;
  const atoms = new Map(graph.atoms.map(a=>[a.id,a]));
  const neighbors = new Map<number, {id:number; order:number; stereo:boolean}[]>();
  for (const [a,b,order=1,stereo] of graph.bonds) {
    for (const [from,to] of [[a,b],[b,a]]) {
      const list = neighbors.get(from) ?? [];
      list.push({id:to,order,stereo:!!stereo});
      neighbors.set(from,list);
    }
  }
  let stereoDependent = false;
  const stop = (kind: Stop, reason: string): never => {throw new ExplorationStop(kind,reason);};
  const occurrence = (z:number,origin:Origin,atom:number|null,path:number[]):Occurrence => {
    if (++occurrences > limits.occurrences) stop("resource-limit","Occurrence budget exhausted");
    if (path.length-1 + Number(origin==="implicit-H") > limits.depth) stop("resource-limit","Depth budget exhausted");
    return {z,origin,atom,path};
  };
  const leaf = (node:Occurrence):Tree => ({layers:[[[node]]],identity:node.origin==="implicit-H" ? "H" : node.origin+node.z});
  function build(id:number, path:number[], closures:number[][]):Tree {
    const parent = path.at(-1)!;
    if (path.includes(id)) {
      if (!allowRingClosure || id!==root.center) return stop("unsupported-rule","Ring expansion required");
      // P-92.1.4.3. Each direction closes at its own copy of the root.
      const closure=[...path,id];
      closures.push(closure);
      return leaf(occurrence(6,"ring-duplicate",id,closure));
    }
    const atom = atoms.get(id);
    if (!atom || atom.charge || atom.isotope || !chemistry[atom.element ?? "C"]) return stop("unsupported-rule","Unsupported composition");
    const [z,valence] = chemistry[atom.element ?? "C"]!;
    const here = [...path,id];
    const node = occurrence(z,"real",id,here);
    const children:Tree[] = [];
    const edges = neighbors.get(id) ?? [];
    const used = edges.reduce((n,e)=>n+e.order,0);
    if (used>valence) stop("unsupported-rule","Unsupported valence");
    if (atom.tetrahedralParity) stereoDependent = true;
    for (const edge of edges) {
      if (edge.stereo) stereoDependent = true;
      if (edge.id !== parent) children.push(build(edge.id,here,closures));
      const neighbor = atoms.get(edge.id);
      for (let copy=1;copy<edge.order;copy++) {
        const number = chemistry[neighbor?.element ?? "C"]?.[0];
        if (!number) return stop("unsupported-rule","Unsupported duplicate origin");
        children.push(leaf(occurrence(number,"duplicate",edge.id,[...here,edge.id])));
      }
    }
    for (let h=used;h<valence;h++) children.push(leaf(occurrence(1,"implicit-H",null,here)));
    // Canonicalize peers by their whole sphere-first signatures. A subtree's deep
    // difference may order tied siblings, but never pre-empts an earlier ligand sphere.
    children.sort((a,b)=>difference(b.layers,a.layers)?.delta ?? 0);
    const layers:Layers=[[[node]]];
    if (children.length) layers.push([children.map(c=>c.layers[0][0][0])]);
    for (let i=1;children.some(c=>c.layers.length>i);i++) {
      layers.push(children.flatMap(c=>c.layers[i] ?? c.layers[i-1]?.flat().map(()=>[]) ?? []));
    }
    const identity = z === 1 ? "H" : z+"("+children.map(c=>c.identity).sort().join(",")+")";
    return {layers,identity};
  }
  function explore():Outcome {
    const attached=neighbors.get(root.center) ?? [];
    const center=atoms.get(root.center);
    if (!Number.isSafeInteger(limits.depth) || !Number.isSafeInteger(limits.occurrences) || limits.depth<1 || limits.occurrences<1)
      return {kind:"resource-limit",reason:"Invalid exploration budget"};
    if (!center || center.isotope || center.charge || roots.some(id=>id!==null && (!attached.some(e=>e.id===id && e.order===1) || id===root.otherEnd)) ||
      (roots[0]!==null && roots[0]===roots[1])) return {kind:"unresolved",reason:"Invalid ligand roots"};
    if (root.otherEnd !== undefined && !attached.some(e=>e.id===root.otherEnd && e.order===2))
      return {kind:"unresolved",reason:"Invalid double-bond root"};
    const hydrogens = (chemistry[center.element ?? "C"]?.[1] ?? 0)-attached.reduce((n,e)=>n+e.order,0);
    if (roots.filter(id=>id===null).length>hydrogens) return {kind:"unresolved",reason:"Missing implicit hydrogen"};
    const trees=roots.map((id,i)=>id===null ? leaf(occurrence(1,"implicit-H",null,[root.center])) : build(id,[root.center],ringClosurePaths[i]));
    const [a,b]=trees;
    const diff=difference(a.layers,b.layers);
    if (!diff) {
      if (stereoDependent || a.identity!==b.identity) return {kind:"unsupported-rule",reason:"Rule 1a exhausted; additional distinctions required"};
      return {kind:"equal"};
    }
    const layers:[Layers,Layers]=[a.layers.slice(0,diff.depth),b.layers.slice(0,diff.depth)];
    return {kind:"priority",occurrences,rule:"P-92.2.1",higher:diff.delta>0?0:1,depth:diff.depth,block:diff.block,
      position:diff.position,layers,duplicates:layers.some(side=>side.some(level=>level.some(block=>block.some(n=>n.origin==="duplicate"))))};
  }
  let outcome:Outcome;
  try { outcome=explore(); }
  catch(error) {
    if (!(error instanceof ExplorationStop)) throw error;
    outcome={kind:error.kind,reason:error.message};
  }
  return {root,roots,occurrences,...outcome,...(allowRingClosure ? {ringClosurePaths} : {})};
}

const symbols:Record<number,string>={0:"0",1:"H",6:"C",7:"N",8:"O",9:"F",16:"S",17:"Cl",35:"Br",53:"I"};
export function describeAcyclicPriority(proof:AcyclicPriority, language:"es"|"en") {
  const [high,low]=[proof.layers[proof.higher],proof.layers[1-proof.higher]];
  const block=(side:Layers)=>side[proof.depth-1][proof.block] ?? [];
  const list=(side:Layers)=>"["+block(side).map(n=>symbols[n.z]).join(", ")+"]";
  const entry=(side:Layers)=>symbols[block(side)[proof.position]?.z ?? 0];
  const tied = proof.depth===2
    ? (language==="en"?"The first sphere is tied.":"La primera esfera queda empatada.")
    : (language==="en"?`The comparisons in the preceding ${proof.depth-1} spheres show no differences.`
      :`Las comparaciones de las ${proof.depth-1} esferas anteriores no presentan diferencias.`);
  return language==="en"
    ? `${tied} In sphere ${proof.depth}, the corresponding branches give ${list(high)} and ${list(low)}. At the first difference, ${entry(high)} outranks ${entry(low)}.`
    : `${tied} En la esfera ${proof.depth}, las ramas correspondientes dan ${list(high)} y ${list(low)}. En la primera diferencia, ${entry(high)} tiene prioridad sobre ${entry(low)}.`;
}
