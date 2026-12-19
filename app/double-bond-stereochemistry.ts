import { compareAcyclicLigands, exocyclicCarbocyclicAlkene, monocyclicTetrahedralLigands, type AcyclicPriority } from "./acyclic-cip-comparison.ts";
import { getMainChainTetrahedralDescriptors } from "./tetrahedral-stereochemistry.ts";
import { stripStereochemicalDescriptors } from "./nomenclature-conventions.ts";
import { legacyGraphsIdentical } from "./iupac1979-name-structure.ts";

export type StereoConfiguration = "E" | "Z";

type StereoElement = "C" | "O" | "N" | "S" | "F" | "Cl" | "Br" | "I";
type StereoBondOrder = 1 | 2 | 3;

export type StereoMolecule = {
  atoms: Array<{
    id: number;
    x: number;
    y: number;
    element?: StereoElement;
    charge?: number;
    tetrahedralParity?: "R" | "S";
  }>;
  bonds: Array<[number, number, StereoBondOrder?] & { 3?: boolean }>;
  rings?: Array<{
    id: number;
    kind: "cycloalkane" | "aromatic";
    atomIds: number[];
  }>;
};

/** Read contract for inspection/layout; editing continues to require StereoMolecule. */
export type ReadonlyStereoMolecule = {
  atoms: readonly StereoMolecule["atoms"][number][];
  bonds: readonly StereoMolecule["bonds"][number][];
  rings?: StereoMolecule["rings"];
};

export type DoubleBondStereoInspection =
  | {
      stereogenic: false;
      configuration: null;
      priorityAtomIds: null;
    }
  | {
      stereogenic: true;
      configuration: StereoConfiguration | null;
      priorityAtomIds: [number, number];
    };

export type DoubleBondStereoInspectionOptions = {
  /**
   * Aromatic Kekulé double bonds are not alkene E/Z centers. This opt-in is
   * reserved for the existing technical aromatic-name view, which explains
   * the engine's Kekulé representation without offering an E/Z interaction.
   */
  includeAromaticKekuleRepresentation?: boolean;
};

export type StereoDescriptor = {
  atomIds: [number, number];
  configuration: StereoConfiguration;
  locant: number;
};

export type AromaticStereochemicalNameOptions = {
  standardName: string;
  technicalName: string;
  descriptors: string[];
};

export type StereoToggleResult<T extends StereoMolecule> =
  | {
      ok: true;
      configuration: StereoConfiguration;
      molecule: T;
    }
  | {
      ok: false;
      error: string;
      reason: "cyclic" | "not-stereogenic" | "not-double-bond";
    };

type CipSignature = {
  atomicNumber: number;
  children: CipSignature[];
};

export type TetrahedralCipPriority = {
  atomId: number | null;
  ringPath?: true;
  rank: number;
  /** Atom IDs in the selectable branch (the implicit hydrogen has no region). */
  branchAtomIds: number[];
  branchBondIds: [number, number][];
  /** Atomic numbers for the first two CIP spheres, in descending order per sphere. */
  sphereAtomicNumbers: [number, number[]];
  firstDifference?: { sphere: number; higherAtomicNumber: number; lowerAtomicNumber: number };
};

export type TetrahedralCipPriorityEvidence = {
  centerAtomId: number;
  priorities: TetrahedralCipPriority[];
  rejoiningLigands?: boolean;
  monocycle?: { ringComparison: AcyclicPriority; ringRoots: [number, number]; comparisons: AcyclicPriority[] };
} | null;

export type DoubleBondCipPriority = {
  atomId: number | null;
  rank: 1 | 2;
  branchAtomIds: number[];
  branchBondIds: [number, number][];
  firstDifference?: { sphere: number; higherAtomicNumber: number; lowerAtomicNumber: number };
};

export type DoubleBondCipPriorityEvidence = {
  atomIds: [number, number];
  configuration: StereoConfiguration | null;
  sides: [DoubleBondCipPriority[], DoubleBondCipPriority[]];
} | null;

const atomicNumbers: Record<StereoElement, number> = {
  C: 6,
  N: 7,
  O: 8,
  S: 16,
  F: 9,
  Cl: 17,
  Br: 35,
  I: 53,
};

const valences: Record<StereoElement, number> = {
  C: 4,
  N: 3,
  O: 2,
  S: 2,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
};

const hydrogenSignature: CipSignature = { atomicNumber: 1, children: [] };

function atomElement(molecule: ReadonlyStereoMolecule, atomId: number): StereoElement | null {
  const atom = molecule.atoms.find((candidate) => candidate.id === atomId);
  return atom ? atom.element ?? "C" : null;
}

function bondOrder(bond: StereoMolecule["bonds"][number]): StereoBondOrder {
  return bond[2] ?? 1;
}

function findBond(molecule: ReadonlyStereoMolecule, left: number, right: number) {
  return molecule.bonds.find(
    (bond) => (bond[0] === left && bond[1] === right)
      || (bond[0] === right && bond[1] === left),
  );
}

export function isAromaticBond(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
) {
  if (!findBond(molecule, leftAtomId, rightAtomId)) return false;
  return Boolean(molecule.rings?.some(
    (ring) => ring.kind === "aromatic"
      && ring.atomIds.includes(leftAtomId)
      && ring.atomIds.includes(rightAtomId),
  ));
}

function atomBonds(molecule: ReadonlyStereoMolecule, atomId: number) {
  return molecule.bonds.filter((bond) => bond[0] === atomId || bond[1] === atomId);
}

function implicitHydrogens(molecule: ReadonlyStereoMolecule, atomId: number) {
  const element = atomElement(molecule, atomId);
  if (!element) return 0;
  const usedValence = atomBonds(molecule, atomId)
    .reduce((total, bond) => total + bondOrder(bond), 0);
  return Math.max(0, valences[element] - usedValence);
}

function compareCipSignatures(left: CipSignature, right: CipSignature): number {
  if (left.atomicNumber !== right.atomicNumber) {
    return left.atomicNumber - right.atomicNumber;
  }

  const length = Math.max(left.children.length, right.children.length);
  for (let index = 0; index < length; index += 1) {
    const leftChild = left.children[index];
    const rightChild = right.children[index];
    if (!leftChild && !rightChild) return 0;
    if (!leftChild) return -1;
    if (!rightChild) return 1;
    const comparison = compareCipSignatures(leftChild, rightChild);
    if (comparison !== 0) return comparison;
  }
  return 0;
}

function terminalSignature(atomicNumber: number): CipSignature {
  return { atomicNumber, children: [] };
}

function buildCipSignature(
  molecule: ReadonlyStereoMolecule,
  atomId: number,
  parentId: number,
  visited: Set<number>,
  depth = 9,
): CipSignature {
  const element = atomElement(molecule, atomId);
  if (!element) return terminalSignature(0);
  const atomicNumber = atomicNumbers[element];
  if (depth <= 0) return terminalSignature(atomicNumber);

  const children: CipSignature[] = [];
  const nextVisited = new Set(visited).add(atomId);
  atomBonds(molecule, atomId).forEach((bond) => {
    const neighborId = bond[0] === atomId ? bond[1] : bond[0];
    const neighborElement = atomElement(molecule, neighborId);
    if (!neighborElement) return;
    const neighborAtomicNumber = atomicNumbers[neighborElement];
    const order = bondOrder(bond);

    if (neighborId === parentId) {
      for (let duplicate = 1; duplicate < order; duplicate += 1) {
        children.push(terminalSignature(neighborAtomicNumber));
      }
      return;
    }

    children.push(
      nextVisited.has(neighborId)
        ? terminalSignature(neighborAtomicNumber)
        : buildCipSignature(molecule, neighborId, atomId, nextVisited, depth - 1),
    );
    for (let duplicate = 1; duplicate < order; duplicate += 1) {
      children.push(terminalSignature(neighborAtomicNumber));
    }
  });

  for (let hydrogen = 0; hydrogen < implicitHydrogens(molecule, atomId); hydrogen += 1) {
    children.push(hydrogenSignature);
  }
  children.sort((left, right) => compareCipSignatures(right, left));
  return { atomicNumber, children };
}

function firstCipDifference(left: CipSignature, right: CipSignature, sphere = 1): {
  sphere: number; higherAtomicNumber: number; lowerAtomicNumber: number;
} | undefined {
  if (left.atomicNumber !== right.atomicNumber) return {
    sphere, higherAtomicNumber: Math.max(left.atomicNumber, right.atomicNumber),
    lowerAtomicNumber: Math.min(left.atomicNumber, right.atomicNumber),
  };
  const length = Math.max(left.children.length, right.children.length);
  for (let index = 0; index < length; index += 1) {
    const leftChild = left.children[index], rightChild = right.children[index];
    if (!leftChild || !rightChild) {
      const present = leftChild ?? rightChild;
      if (!present) continue;
      return { sphere: sphere + 1, higherAtomicNumber: leftChild ? present.atomicNumber : 0,
        lowerAtomicNumber: rightChild ? present.atomicNumber : 0 };
    }
    const difference = firstCipDifference(leftChild, rightChild, sphere + 1);
    if (difference) return difference;
  }
  return undefined;
}

function branchRegion(molecule: ReadonlyStereoMolecule, centerAtomId: number, firstAtomId: number) {
  const atomIds = new Set<number>([firstAtomId]), pending = [firstAtomId];
  while (pending.length) {
    const current = pending.pop()!;
    for (const bond of atomBonds(molecule, current)) {
      const next = bond[0] === current ? bond[1] : bond[0];
      if (next === centerAtomId || atomIds.has(next)) continue;
      atomIds.add(next); pending.push(next);
    }
  }
  const bondIds = molecule.bonds.filter(([left, right]) =>
    atomIds.has(left) && atomIds.has(right) || left === centerAtomId && atomIds.has(right)
      || right === centerAtomId && atomIds.has(left))
    .map(([left, right]): [number, number] => [left, right]);
  return { atomIds: [...atomIds], bondIds };
}

function monocyclicTetrahedralPriorities(molecule: ReadonlyStereoMolecule, centerAtomId: number,
  scope: NonNullable<ReturnType<typeof monocyclicTetrahedralLigands>>): TetrahedralCipPriorityEvidence {
  const {roots,ringRoots,compare}=scope;
  const ringComparison=compare(ringRoots);
  if (ringComparison.kind!=="priority") return null;
  // Fill the order from proven pairwise precedences rather than a depth-first signature.
  const pairs=new Map<number | null,Map<number | null,AcyclicPriority>>(roots.map(root=>[root,new Map()]));
  const rank=new Map(roots.map(root=>[root,1]));
  for (const [i,a] of roots.entries()) for (const b of roots.slice(i+1)) {
    const proof=a===ringRoots[0] && b===ringRoots[1] || a===ringRoots[1] && b===ringRoots[0]
      ? ringComparison : compare([a,b]);
    if (proof.kind!=="priority") return null;
    const higher=proof===ringComparison ? ringRoots[proof.higher] : [a,b][proof.higher];
    const lower=higher===a?b:a;
    pairs.get(higher)!.set(lower,proof.higher===0?proof:{...proof,higher:0,layers:[proof.layers[1],proof.layers[0]]});
    rank.set(lower,rank.get(lower)!+1);
  }
  if (new Set(rank.values()).size!==4) return null;
  const ordered=roots.toSorted((a,b)=>rank.get(a)!-rank.get(b)!);
  const comparisons=ordered.slice(0,-1).map((a,i)=>pairs.get(a)!.get(ordered[i+1])!);
  const priorities=ordered.map((atomId,i):TetrahedralCipPriority=>{
    const side=ringRoots.findIndex(id=>id===atomId);
    const ringPath=side!==-1;
    const region=atomId===null ? {atomIds:[],bondIds:[]}
      : ringPath ? cipWitnessRegion(ringComparison,side,centerAtomId) : branchRegion(molecule,centerAtomId,atomId);
    const proof=comparisons[i];
    const atomicNumber=(side: number)=>proof.layers[side][proof.depth-1][proof.block]?.[proof.position]?.z ?? 0;
    const signature=atomId===null ? hydrogenSignature : buildCipSignature(molecule,atomId,centerAtomId,new Set([centerAtomId]),1);
    return {atomId,rank:i+1,branchAtomIds:region.atomIds,branchBondIds:region.bondIds,
      ...(ringPath?{ringPath:true}:{}),
      sphereAtomicNumbers:[signature.atomicNumber,signature.children.map(c=>c.atomicNumber).sort((a,b)=>b-a)],
      ...(proof?{firstDifference:{sphere:proof.depth,higherAtomicNumber:atomicNumber(0),lowerAtomicNumber:atomicNumber(1)}}:{})};
  });
  return {centerAtomId,priorities,monocycle:{ringComparison,ringRoots,comparisons}};
}

/** Project only the paths in the decisive sibling block onto real bonds. */
function cipWitnessRegion(proof:AcyclicPriority, side:number, center:number) {
  const atoms=new Set<number>(), bonds=new Map<string,[number,number]>();
  const occurrences=proof.layers[side][proof.depth-1][proof.block] ?? [];
  for (const {path} of occurrences) for (let i=1;i<path.length;i++) {
    const a=path[i-1], b=path[i];
    if (b!==center) atoms.add(b);
    bonds.set(a<b?`${a}:${b}`:`${b}:${a}`,[a,b]);
  }
  return {atomIds:[...atoms],bondIds:[...bonds.values()]};
}

/** Uses the same recursive CIP ligand signatures as alkene-priority analysis.
 * The absolute R/S descriptor itself remains assigned by OpenChemLib. */
export function inspectTetrahedralCipPriorities(
  molecule: ReadonlyStereoMolecule,
  centerAtomId: number,
  normative = false,
): TetrahedralCipPriorityEvidence {
  const monocycle=normative ? monocyclicTetrahedralLigands(molecule,centerAtomId) : undefined;
  if (monocycle) return monocyclicTetrahedralPriorities(molecule,centerAtomId,monocycle);
  const candidates: AttachedSubstituent[] = atomBonds(molecule, centerAtomId).flatMap(bond => {
    const atomId = bond[0] === centerAtomId ? bond[1] : bond[0];
    return [{ atomId, signature: buildCipSignature(molecule, atomId, centerAtomId, new Set([centerAtomId])) }];
  });
  for (let hydrogen = 0; hydrogen < implicitHydrogens(molecule, centerAtomId); hydrogen += 1)
    candidates.push({ atomId: null, signature: hydrogenSignature });
  if (candidates.length !== 4) return null;
  // For the 2013 pedagogical inspector, exhaust the proximal spheres before
  // descending into a subtree. OpenChemLib owns the absolute assignment.
  const proximal = (a:CipSignature,b:CipSignature) => {
    if (!normative || a.atomicNumber!==b.atomicNumber) return;
    for (let i=0;i<Math.max(a.children.length,b.children.length);i++) {
      const x=a.children[i]?.atomicNumber ?? 0, y=b.children[i]?.atomicNumber ?? 0;
      if (x!==y) return {delta:x-y,sphere:2,higherAtomicNumber:Math.max(x,y),lowerAtomicNumber:Math.min(x,y)};
    }
  };
  candidates.sort((left,right)=>proximal(right.signature,left.signature)?.delta ??
    compareCipSignatures(right.signature,left.signature));
  for (let index = 1; index < candidates.length; index += 1)
    if (compareCipSignatures(candidates[index - 1].signature, candidates[index].signature) === 0) return null;
  const priorities = candidates.map((candidate, index): TetrahedralCipPriority => {
    const region = candidate.atomId === null ? { atomIds: [], bondIds: [] as [number, number][] }
      : branchRegion(molecule, centerAtomId, candidate.atomId);
    const comparison = index < candidates.length - 1
      ? proximal(candidate.signature,candidates[index + 1].signature) ?? firstCipDifference(candidate.signature, candidates[index + 1].signature) : undefined;
    return { atomId: candidate.atomId, rank: index + 1, branchAtomIds: region.atomIds,
      branchBondIds: region.bondIds,
      sphereAtomicNumbers: [candidate.signature.atomicNumber,
        candidate.signature.children.map(child => child.atomicNumber).sort((a,b) => b-a)],
      ...(comparison ? { firstDifference: comparison } : {}) };
  });
  // Ligands that rejoin through a ring do not have distinct atom-only regions.
  // Keep each selectable target local to its root bond in that case.
  let rejoiningLigands=false;
  for (let left = 0; left < priorities.length; left += 1) for (let right = left + 1; right < priorities.length; right += 1) {
    const a = priorities[left], b = priorities[right];
    if (a.atomId === null || b.atomId === null) continue;
    if (a.branchAtomIds.some(id => b.branchAtomIds.includes(id))) {
      rejoiningLigands=true;
      for (const item of [a, b]) {
        item.branchAtomIds = [item.atomId!];
        item.branchBondIds = [[centerAtomId, item.atomId!]];
      }
    }
  }
  return { centerAtomId, priorities, ...(rejoiningLigands?{rejoiningLigands}:{}) };
}

type AttachedSubstituent = {
  atomId: number | null;
  signature: CipSignature;
};

function attachedSubstituents(
  molecule: ReadonlyStereoMolecule,
  alkeneAtomId: number,
  otherAlkeneAtomId: number,
): AttachedSubstituent[] {
  const candidates: AttachedSubstituent[] = [];
  atomBonds(molecule, alkeneAtomId).forEach((bond) => {
    const neighborId = bond[0] === alkeneAtomId ? bond[1] : bond[0];
    if (neighborId === otherAlkeneAtomId) return;
    candidates.push({
      atomId: neighborId,
      signature: buildCipSignature(
        molecule,
        neighborId,
        alkeneAtomId,
        new Set([alkeneAtomId]),
      ),
    });
  });

  for (
    let hydrogen = 0;
    hydrogen < implicitHydrogens(molecule, alkeneAtomId);
    hydrogen += 1
  ) {
    candidates.push({ atomId: null, signature: hydrogenSignature });
  }

  return candidates;
}

function prioritySubstituent(
  molecule: ReadonlyStereoMolecule,
  alkeneAtomId: number,
  otherAlkeneAtomId: number,
): number | null {
  const candidates = attachedSubstituents(molecule, alkeneAtomId, otherAlkeneAtomId);
  if (candidates.length !== 2) return null;
  const comparison = compareCipSignatures(candidates[0].signature, candidates[1].signature);
  if (comparison === 0) return null;
  return comparison > 0 ? candidates[0].atomId : candidates[1].atomId;
}

type ExocyclicScope = NonNullable<ReturnType<typeof exocyclicCarbocyclicAlkene>>;

function atomBelongsToCycle(molecule: ReadonlyStereoMolecule, center: number) {
  const neighbors=atomBonds(molecule,center).map(([a,b])=>a===center?b:a);
  for (const start of neighbors) {
    const seen=new Set([center]), pending=[start];
    while (pending.length) {
      const id=pending.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (id!==start && neighbors.includes(id)) return true;
      for (const [a,b] of atomBonds(molecule,id)) if (!seen.has(a===id?b:a)) pending.push(a===id?b:a);
    }
  }
  return false;
}

function cyclicEndComparison(molecule: ReadonlyStereoMolecule, center: number, other: number, scope: ExocyclicScope) {
  const roots: (number|null)[] = atomBonds(molecule,center)
    .map(([a,b])=>a===center?b:a).filter(id=>id!==other);
  for (let h=0;h<implicitHydrogens(molecule,center);h++) roots.push(null);
  if (roots.length!==2) return;
  const pair=roots as [number|null,number|null];
  const proof=scope.compare(center,other,pair);
  return proof ? {roots:pair,proof} : undefined;
}

/** Map only real traversed edges to the canvas; duplicate CIP nodes are not atoms. */
function cyclicLigandRegion(proof: AcyclicPriority, side: 0|1, center: number) {
  const atoms=new Set<number>(), bonds=new Map<string,[number,number]>();
  for (const layer of proof.layers[side]) for (const block of layer) for (const node of block) {
    if (node.origin!=="real" && node.origin!=="implicit-H") continue;
    for (const id of node.path) if (id!==center) atoms.add(id);
    for (let i=1;i<node.path.length;i++) {
      const a=node.path[i-1]!, b=node.path[i]!;
      bonds.set([Math.min(a,b),Math.max(a,b)].join(":"),[a,b]);
    }
  }
  return {atomIds:[...atoms],bondIds:[...bonds.values()]};
}

/** Returns the two ligand priorities at each alkene endpoint, using the same
 * recursive CIP signatures that determine E/Z. Regions are mapped to the
 * original graph IDs so callers can attach exact canvas selections. */
export function inspectDoubleBondCipPriorities(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
): DoubleBondCipPriorityEvidence {
  const inspection = inspectDoubleBondStereochemistry(molecule, leftAtomId, rightAtomId);
  if (!inspection.stereogenic) return null;
  const cyclic=exocyclicCarbocyclicAlkene(molecule,leftAtomId,rightAtomId);
  if (cyclic) {
    const sides: DoubleBondCipPriority[][]=[];
    for (const [center,other] of [[leftAtomId,rightAtomId],[rightAtomId,leftAtomId]]) {
      const end=cyclicEndComparison(molecule,center!,other!,cyclic);
      if (!end || end.proof.kind!=="priority") return null;
      const proof=end.proof;
      sides.push([proof.higher,1-proof.higher].map((index,rank)=>{
        const side=index as 0|1, region=cyclicLigandRegion(proof,side,center!);
        return {atomId:end.roots[side],rank:(rank+1) as 1|2,branchAtomIds:region.atomIds,branchBondIds:region.bondIds};
      }));
    }
    return {atomIds:[leftAtomId,rightAtomId],configuration:inspection.configuration,
      sides:sides as [DoubleBondCipPriority[],DoubleBondCipPriority[]]};
  }
  const sides: [DoubleBondCipPriority[], DoubleBondCipPriority[]] = [leftAtomId, rightAtomId].map((center, index) => {
    const other = index === 0 ? rightAtomId : leftAtomId;
    const candidates = attachedSubstituents(molecule, center, other);
    candidates.sort((left, right) => compareCipSignatures(right.signature, left.signature));
    return candidates.map((candidate, candidateIndex) => {
      const region = candidate.atomId === null ? { atomIds: [], bondIds: [] as [number, number][] }
        : branchRegion(molecule, center, candidate.atomId);
      const difference = candidateIndex === 0
        ? firstCipDifference(candidate.signature, candidates[1].signature) : undefined;
      return { atomId: candidate.atomId, rank: (candidateIndex + 1) as 1 | 2,
        branchAtomIds: region.atomIds, branchBondIds: region.bondIds,
        ...(difference ? { firstDifference: difference } : {}) };
    });
  }) as [DoubleBondCipPriority[], DoubleBondCipPriority[]];
  return { atomIds: [leftAtomId, rightAtomId], configuration: inspection.configuration, sides };
}

function signedSide(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
  substituentAtomId: number,
) {
  const left = molecule.atoms.find((atom) => atom.id === leftAtomId);
  const right = molecule.atoms.find((atom) => atom.id === rightAtomId);
  const substituent = molecule.atoms.find((atom) => atom.id === substituentAtomId);
  if (!left || !right || !substituent) return 0;
  const axisX = right.x - left.x;
  const axisY = right.y - left.y;
  return axisX * (substituent.y - left.y) - axisY * (substituent.x - left.x);
}

function configurationFromGeometry(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
  leftPriorityAtomId: number,
  rightPriorityAtomId: number,
): StereoConfiguration | null {
  const leftSide = signedSide(molecule, leftAtomId, rightAtomId, leftPriorityAtomId);
  const rightSide = signedSide(molecule, leftAtomId, rightAtomId, rightPriorityAtomId);
  if (Math.abs(leftSide) < 0.0001 || Math.abs(rightSide) < 0.0001) return null;
  return leftSide * rightSide > 0 ? "Z" : "E";
}

export function inspectDoubleBondStereochemistry(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
  options: DoubleBondStereoInspectionOptions = {},
): DoubleBondStereoInspection {
  const bond = findBond(molecule, leftAtomId, rightAtomId);
  if (!bond || bondOrder(bond) !== 2) {
    return { stereogenic: false, configuration: null, priorityAtomIds: null };
  }
  if (
    isAromaticBond(molecule, leftAtomId, rightAtomId)
    && !options.includeAromaticKekuleRepresentation
  ) {
    return { stereogenic: false, configuration: null, priorityAtomIds: null };
  }
  if (
    atomElement(molecule, leftAtomId) !== "C"
    || atomElement(molecule, rightAtomId) !== "C"
  ) {
    return { stereogenic: false, configuration: null, priorityAtomIds: null };
  }

  const cyclic=exocyclicCarbocyclicAlkene(molecule,leftAtomId,rightAtomId);
  if (cyclic) {
    const left=cyclicEndComparison(molecule,leftAtomId,rightAtomId,cyclic);
    const right=cyclicEndComparison(molecule,rightAtomId,leftAtomId,cyclic);
    if (!left || !right || left.proof.kind!=="priority" || right.proof.kind!=="priority")
      return {stereogenic:false,configuration:null,priorityAtomIds:null};
    const l=left.roots[left.proof.higher], r=right.roots[right.proof.higher];
    if (l===null || r===null) return {stereogenic:false,configuration:null,priorityAtomIds:null};
    return {stereogenic:true,priorityAtomIds:[l,r],
      configuration:bond[3] === true ? configurationFromGeometry(molecule,leftAtomId,rightAtomId,l,r) : null};
  }
  // A bridge, fused system or unsupported ring composition cannot use the
  // acyclic signature as evidence for an exocyclic assignment.
  if (isAcyclicBond(molecule,leftAtomId,rightAtomId)
    && (atomBelongsToCycle(molecule,leftAtomId) || atomBelongsToCycle(molecule,rightAtomId)))
    return {stereogenic:false,configuration:null,priorityAtomIds:null};
  const leftPriorityAtomId = prioritySubstituent(molecule, leftAtomId, rightAtomId);
  const rightPriorityAtomId = prioritySubstituent(molecule, rightAtomId, leftAtomId);
  if (leftPriorityAtomId === null || rightPriorityAtomId === null) {
    return { stereogenic: false, configuration: null, priorityAtomIds: null };
  }

  return {
    stereogenic: true,
    configuration: configurationFromGeometry(
      molecule,
      leftAtomId,
      rightAtomId,
      leftPriorityAtomId,
      rightPriorityAtomId,
    ),
    priorityAtomIds: [leftPriorityAtomId, rightPriorityAtomId],
  };
}

function componentAfterCut(
  molecule: ReadonlyStereoMolecule,
  startAtomId: number,
  cutLeft: number,
  cutRight: number,
) {
  const seen = new Set<number>();
  const pending = [startAtomId];
  while (pending.length) {
    const atomId = pending.pop()!;
    if (seen.has(atomId)) continue;
    seen.add(atomId);
    atomBonds(molecule, atomId).forEach((bond) => {
      const neighborId = bond[0] === atomId ? bond[1] : bond[0];
      const isCutBond = (atomId === cutLeft && neighborId === cutRight)
        || (atomId === cutRight && neighborId === cutLeft);
      if (!isCutBond && !seen.has(neighborId)) pending.push(neighborId);
    });
  }
  return seen;
}

function rootedLigand(molecule: ReadonlyStereoMolecule, root: number, center: number) {
  const ids = componentAfterCut(molecule, root, root, center);
  return {
    atoms: molecule.atoms.filter(atom => ids.has(atom.id)),
    bonds: molecule.bonds.filter(([a,b]) => ids.has(a) && ids.has(b)),
  };
}

export type DoubleBondLigandEvidence = {
  atomId: number | null;
  branchAtomIds: number[];
  branchBondIds: [number, number][];
  spheres: [number, number[]];
  duplicatesInSecondSphere: boolean;
};

export type DoubleBondEndpointEvidence = {
  atomId: number;
  ligands: [DoubleBondLigandEvidence, DoubleBondLigandEvidence];
  equivalent: boolean;
  comparison?: { higher: 0 | 1; sphere: number; deep?: AcyclicPriority; ringPaths?: boolean; position: number; higherAtomicNumber: number; lowerAtomicNumber: number };
};

export type DoubleBondUnitEvidence = {
  atomIds: [number, number];
  ends: [DoubleBondEndpointEvidence, DoubleBondEndpointEvidence];
  state: "specified" | "unspecified" | "nonstereogenic" | "limited";
  configuration: StereoConfiguration | null;
  configurationSpecified: boolean;
  relationship: "same" | "opposite" | null;
};

/** Assignment comes from the existing inspection. Import or editing must
 * explicitly mark the bond before its geometry becomes stereochemical evidence. */
export function inspectDoubleBondUnit(
  molecule: ReadonlyStereoMolecule, a: number, b: number, allowDeep = true,
): DoubleBondUnitEvidence | undefined {
  const bond = findBond(molecule, a, b);
  const cyclic=exocyclicCarbocyclicAlkene(molecule,a,b);
  if (!bond || bondOrder(bond) !== 2 || a === b || isAromaticBond(molecule,a,b)
    || (!cyclic && molecule.rings?.some(ring => ring.atomIds.includes(a) || ring.atomIds.includes(b)))) return;
  const validEnd = (center: number, other: number) =>
    atomElement(molecule,center) === "C" && !molecule.atoms.find(atom => atom.id === center)?.charge
    && atomBonds(molecule,center).every(edge => (edge[0] === other || edge[1] === other) || bondOrder(edge) === 1);
  if (!validEnd(a,b) || !validEnd(b,a) || !isAcyclicBond(molecule,a,b)) return;

  const inspection = inspectDoubleBondStereochemistry(molecule,a,b);
  const end = (center: number, other: number, index: 0 | 1): DoubleBondEndpointEvidence | undefined => {
    const candidates = attachedSubstituents(molecule,center,other);
    if (candidates.length !== 2) return;
    if (cyclic) {
      const pair=cyclicEndComparison(molecule,center,other,cyclic);
      if (!pair) return;
      const proof=pair.proof;
      const ligands=pair.roots.map((atomId,i): DoubleBondLigandEvidence => {
        const candidate=candidates.find(item=>item.atomId===atomId)!;
        const region=proof.kind==="priority" ? cyclicLigandRegion(proof,i as 0|1,center)
          : atomId===null ? {atomIds:[],bondIds:[] as [number,number][]}
          : {atomIds:[atomId],bondIds:[[center,atomId] as [number,number]]};
        return {atomId,branchAtomIds:region.atomIds,branchBondIds:region.bondIds,
          spheres:[candidate.signature.atomicNumber,candidate.signature.children.map(child=>child.atomicNumber)],
          duplicatesInSecondSphere:atomId!==null && atomBonds(molecule,atomId).some(edge=>bondOrder(edge)>1)};
      }) as [DoubleBondLigandEvidence,DoubleBondLigandEvidence];
      const value: DoubleBondEndpointEvidence={atomId:center,ligands,equivalent:proof.kind==="equal"};
      if (proof.kind!=="priority") return value;
      const z=(side:number)=>proof.layers[side][proof.depth-1][proof.block]?.[proof.position]?.z ?? 0;
      return {...value,comparison:{higher:proof.higher,sphere:proof.depth,position:proof.position,
        ...(cyclic.ring.has(center) && pair.roots.every(id=>id!==null && cyclic.ring.has(id)) ? {ringPaths:true} : {}),
        ...(proof.depth>2 ? {deep:proof} : {}),higherAtomicNumber:z(proof.higher),lowerAtomicNumber:z(1-proof.higher)}};
    }
    const ligand = ({atomId,signature}: AttachedSubstituent): DoubleBondLigandEvidence => {
      const region = atomId === null ? {atomIds: [], bondIds: []} : branchRegion(molecule,center,atomId);
      return { atomId, branchAtomIds: region.atomIds, branchBondIds: region.bondIds,
        spheres: [signature.atomicNumber,signature.children.map(child => child.atomicNumber)],
        duplicatesInSecondSphere: atomId !== null && atomBonds(molecule,atomId).some(edge => bondOrder(edge) > 1) };
    };
    const [left,right] = [ligand(candidates[0]!),ligand(candidates[1]!)];
    if (left.branchAtomIds.some(id => right.branchAtomIds.includes(id))) return;
    let equivalent = left.atomId === null && right.atomId === null;
    if (left.atomId !== null && right.atomId !== null
      && compareCipSignatures(candidates[0]!.signature,candidates[1]!.signature) === 0) {
      const x = rootedLigand(molecule,left.atomId,center), y = rootedLigand(molecule,right.atomId,center);
      // The rooted identity verifier is constitutional. Configured branches
      // require stereo-aware identity before equivalence can be asserted.
      equivalent = ![x,y].some(branch => branch.atoms.some(atom => atom.tetrahedralParity)
        || branch.bonds.some(edge => edge[3])) && legacyGraphsIdentical(x,y,new Map([[left.atomId,right.atomId]]));
    }
    const value: DoubleBondEndpointEvidence = {atomId:center,ligands:[left,right],equivalent};
    if (equivalent) return value;
    const [x,nextX] = left.spheres, [y,nextY] = right.spheres;
    const sphere = x !== y ? 1 : 2;
    if (sphere === 2 && [left,right].some(item => item.atomId !== null &&
      (molecule.rings?.some(ring => ring.kind === "aromatic" && ring.atomIds.includes(item.atomId!))
      || atomBonds(molecule,item.atomId).some(([u,v]) =>
        molecule.atoms.some(atom => (atom.id === u || atom.id === v) && atom.charge))))) return value;
    const position = sphere === 1 ? 0 : nextX.findIndex((n,i) => n !== nextY[i]);
    const first = sphere === 1 ? x : nextX[position], second = sphere === 1 ? y : nextY[position];
    if (position < 0 && allowDeep && inspection.stereogenic) {
      const proof = compareAcyclicLigands(molecule,{center,otherEnd:other},[left.atomId,right.atomId]);
      if (proof.kind === "priority" && proof.depth > 2 && value.ligands[proof.higher].atomId === inspection.priorityAtomIds[index]) {
        const z = (side:number) => proof.layers[side][proof.depth-1][proof.block]?.[proof.position]?.z ?? 0;
        return {...value,comparison:{deep:proof,higher:proof.higher,sphere:proof.depth,position:proof.position,
          higherAtomicNumber:z(proof.higher),lowerAtomicNumber:z(1-proof.higher)}};
      }
    }
    if (position < 0 || !first || !second || first === second) return value;
    const higher = first > second ? 0 : 1;
    if (inspection.stereogenic && value.ligands[higher].atomId !== inspection.priorityAtomIds[index]) return value;
    return {...value,comparison:{higher,sphere,position,higherAtomicNumber:Math.max(first,second),
      lowerAtomicNumber:Math.min(first,second)}};
  };
  const left = end(a,b,0), right = end(b,a,1);
  if (!left || !right) return;
  const configurationSpecified = bond[3] === true;
  const configuration = inspection.stereogenic && configurationSpecified ? inspection.configuration : null;
  const state = left.equivalent || right.equivalent ? "nonstereogenic"
    : left.comparison && right.comparison && inspection.stereogenic && (!configurationSpecified || configuration)
      ? configuration ? "specified" : "unspecified" : "limited";
  return {atomIds:[a,b],ends:[left,right],state,configuration,configurationSpecified,
    relationship:state === "specified" ? configuration === "Z" ? "same" : "opposite" : null};
}

function isAcyclicBond(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
) {
  return !componentAfterCut(molecule, leftAtomId, leftAtomId, rightAtomId)
    .has(rightAtomId);
}

/** True only for the non-aromatic, acyclic C=C bonds that the canvas can switch. */
export function isDoubleBondEZToggleAvailable(
  molecule: ReadonlyStereoMolecule,
  leftAtomId: number,
  rightAtomId: number,
) {
  if (isAromaticBond(molecule, leftAtomId, rightAtomId)) return false;
  return inspectDoubleBondStereochemistry(molecule, leftAtomId, rightAtomId).stereogenic
    && isAcyclicBond(molecule, leftAtomId, rightAtomId);
}

function rotateComponent(
  molecule: StereoMolecule,
  atomIds: Set<number>,
  centerAtomId: number,
  angle: number,
) {
  const center = molecule.atoms.find((atom) => atom.id === centerAtomId);
  if (!center) return;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  molecule.atoms.forEach((atom) => {
    if (!atomIds.has(atom.id) || atom.id === centerAtomId) return;
    const relativeX = atom.x - center.x;
    const relativeY = atom.y - center.y;
    atom.x = center.x + relativeX * cosine - relativeY * sine;
    atom.y = center.y + relativeX * sine + relativeY * cosine;
  });
}

function reflectComponentAcrossBond(
  molecule: StereoMolecule,
  atomIds: Set<number>,
  fixedAtomId: number,
  leftAtomId: number,
  rightAtomId: number,
) {
  const left = molecule.atoms.find((atom) => atom.id === leftAtomId);
  const right = molecule.atoms.find((atom) => atom.id === rightAtomId);
  if (!left || !right) return;
  const axisX = right.x - left.x;
  const axisY = right.y - left.y;
  const length = Math.hypot(axisX, axisY) || 1;
  const unitX = axisX / length;
  const unitY = axisY / length;

  molecule.atoms.forEach((atom) => {
    if (!atomIds.has(atom.id) || atom.id === fixedAtomId) return;
    const relativeX = atom.x - left.x;
    const relativeY = atom.y - left.y;
    const projection = relativeX * unitX + relativeY * unitY;
    const perpendicular = relativeX * -unitY + relativeY * unitX;
    atom.x = left.x + projection * unitX + perpendicular * unitY;
    atom.y = left.y + projection * unitY - perpendicular * unitX;
  });
}

export function setDoubleBondGeometry<T extends StereoMolecule>(
  molecule: T,
  leftAtomId: number,
  rightAtomId: number,
  target: StereoConfiguration,
): StereoToggleResult<T> {
  const bond = findBond(molecule, leftAtomId, rightAtomId);
  if (!bond || bondOrder(bond) !== 2) {
    return {
      ok: false,
      reason: "not-double-bond",
      error: "Selecciona un enlace doble C=C para cambiar su configuración E/Z.",
    };
  }

  const inspection = inspectDoubleBondStereochemistry(molecule, leftAtomId, rightAtomId);
  if (!inspection.stereogenic) {
    return {
      ok: false,
      reason: "not-stereogenic",
      error: "Ese doble enlace no presenta isomería E/Z porque uno de sus carbonos tiene dos sustituyentes equivalentes.",
    };
  }

  if (!isAcyclicBond(molecule, leftAtomId, rightAtomId)) {
    return {
      ok: false,
      reason: "cyclic",
      error: "Este doble enlace pertenece a un ciclo y no puede rotarse como un alqueno acíclico.",
    };
  }
  const leftComponent = componentAfterCut(molecule, leftAtomId, leftAtomId, rightAtomId);
  const rightComponent = componentAfterCut(molecule, rightAtomId, leftAtomId, rightAtomId);

  const next = {
    ...molecule,
    atoms: molecule.atoms.map((atom) => ({ ...atom })),
    bonds: molecule.bonds.map((candidate) => [...candidate]),
    rings: molecule.rings?.map((ring) => ({ ...ring, atomIds: [...ring.atomIds] })),
  } as T;
  const [leftPriorityAtomId, rightPriorityAtomId] = inspection.priorityAtomIds;
  if (
    Math.abs(signedSide(next, leftAtomId, rightAtomId, leftPriorityAtomId)) < 0.0001
  ) {
    rotateComponent(next, leftComponent, leftAtomId, Math.PI / 3);
  }
  if (
    Math.abs(signedSide(next, leftAtomId, rightAtomId, rightPriorityAtomId)) < 0.0001
  ) {
    rotateComponent(next, rightComponent, rightAtomId, -Math.PI / 3);
  }

  const prepared = inspectDoubleBondStereochemistry(next, leftAtomId, rightAtomId);
  if (!prepared.stereogenic || prepared.configuration !== target) {
    reflectComponentAcrossBond(
      next,
      rightComponent,
      rightAtomId,
      leftAtomId,
      rightAtomId,
    );
  }

  const finalInspection = inspectDoubleBondStereochemistry(next, leftAtomId, rightAtomId);
  if (!finalInspection.stereogenic || finalInspection.configuration !== target) {
    return {
      ok: false,
      reason: "not-stereogenic",
      error: "No fue posible representar con claridad la configuración E/Z de ese enlace.",
    };
  }

  const configuredBond = findBond(next, leftAtomId, rightAtomId);
  if (configuredBond) configuredBond[3] = true;

  return { ok: true, molecule: next, configuration: target };
}

export function toggleDoubleBondGeometry<T extends StereoMolecule>(
  molecule: T,
  leftAtomId: number,
  rightAtomId: number,
): StereoToggleResult<T> {
  const inspection = inspectDoubleBondStereochemistry(
    molecule,
    leftAtomId,
    rightAtomId,
  );
  const target: StereoConfiguration = inspection.stereogenic
    && inspection.configuration === "Z"
    ? "E"
    : "Z";
  return setDoubleBondGeometry(molecule, leftAtomId, rightAtomId, target);
}

/** Educational cis/trans input: identify a reference pair from connectivity,
 * then compare that pair with the same CIP priorities used by the E/Z editor.
 * A CIP tie alone is not proof that two entire substituents are identical. */
export function setCisTransGeometry<T extends StereoMolecule>(
  molecule: T,
  relationship: "cis" | "trans",
): { ok: true; molecule: T; configuration: StereoConfiguration; atomIds: [number, number] }
  | { ok: false; error: string } {
  const candidates = molecule.bonds.filter(([left, right, order = 1]) => order === 2
    && inspectDoubleBondStereochemistry(molecule, left, right).stereogenic);
  if (candidates.length !== 1) return { ok: false, error: candidates.length
    ? "El descriptor cis/trans es ambiguo: hay varios dobles enlaces estereogénicos. Usa descriptores E/Z con localizadores."
    : "El descriptor cis/trans no es válido: no hay un doble enlace C=C que presente isomería geométrica." };
  const [left, right] = candidates[0];
  if (!isDoubleBondEZToggleAvailable(molecule, left, right)) return {
    ok: false, error: "El descriptor cis/trans de un doble enlace cíclico no está admitido por el editor. Usa un alqueno acíclico.",
  };
  const leftGroups = attachedSubstituents(molecule, left, right);
  const rightGroups = attachedSubstituents(molecule, right, left);
  const matches = (a: AttachedSubstituent, b: AttachedSubstituent) => {
    if (a.atomId === null || b.atomId === null) return a.atomId === b.atomId;
    if (compareCipSignatures(a.signature, b.signature) !== 0) return false;
    return legacyGraphsIdentical(rootedLigand(molecule,a.atomId,left), rootedLigand(molecule,b.atomId,right),
      new Map([[a.atomId, b.atomId]]));
  };
  // Conventional disubstituted alkenes use the two hydrogens, even when the
  // two remaining groups also happen to be identical (for example but-2-ene).
  const hydrogens = leftGroups.find(g => g.atomId === null)
    && rightGroups.find(g => g.atomId === null);
  const pairs = hydrogens ? [[null, null]] : leftGroups.flatMap(a =>
    rightGroups.filter(b => matches(a, b)).map(b => [a.atomId, b.atomId]));
  if (pairs.length !== 1) return {
    ok: false,
    error: "La referencia cis/trans es ambigua: no se identifica un único par de sustituyentes iguales. Usa E/Z para especificar la configuración.",
  };
  const inspection = inspectDoubleBondStereochemistry(molecule, left, right);
  if (!inspection.stereogenic) return { ok: false, error: "Ese enlace no presenta isomería E/Z." };
  const [leftReference, rightReference] = pairs[0];
  const samePriority = (leftReference === inspection.priorityAtomIds[0])
    === (rightReference === inspection.priorityAtomIds[1]);
  const configuration: StereoConfiguration = (relationship === "cis") === samePriority ? "Z" : "E";
  const configured = setDoubleBondGeometry(molecule, left, right, configuration);
  return configured.ok ? { ...configured, atomIds: [left, right] } : configured;
}

export function getMainChainStereoDescriptors(
  molecule: StereoMolecule,
  mainChain: number[],
  explicitOnly = false,
): StereoDescriptor[] {
  const descriptors: StereoDescriptor[] = [];
  mainChain.slice(0, -1).forEach((leftAtomId, index) => {
    const rightAtomId = mainChain[index + 1];
    // E/Z descriptors are only meaningful for an acyclic alkene in this
    // simulator. A C=C inside any ring is geometrically constrained and must
    // never be added to the suggested name.
    if (explicitOnly && findBond(molecule, leftAtomId, rightAtomId)?.[3] !== true) return;
    if (!isDoubleBondEZToggleAvailable(molecule, leftAtomId, rightAtomId)) return;
    const inspection = inspectDoubleBondStereochemistry(
      molecule,
      leftAtomId,
      rightAtomId,
    );
    if (!inspection.stereogenic || !inspection.configuration) return;
    descriptors.push({
      atomIds: [leftAtomId, rightAtomId],
      configuration: inspection.configuration,
      locant: index + 1,
    });
  });
  return descriptors;
}

export function formatStereochemicalName(
  molecule: StereoMolecule,
  mainChain: number[],
  baseName: string,
  options: { explicitDoubleBonds?: boolean; includeTetrahedral?: boolean } = {},
) {
  // Analysis may already include explicit E/Z. Rebuild one descriptor set from
  // the graph rather than prefixing a previously formatted stereochemical name.
  const constitutionalName = stripStereochemicalDescriptors(baseName);
  const descriptors = [
    ...getMainChainStereoDescriptors(molecule, mainChain, options.explicitDoubleBonds).map((descriptor) => ({
      locant: descriptor.locant,
      configuration: descriptor.configuration,
    })),
    ...(options.includeTetrahedral === false ? [] : getMainChainTetrahedralDescriptors(molecule, mainChain)).map((descriptor) => ({
      locant: descriptor.locant,
      configuration: descriptor.configuration,
    })),
  ].sort((left, right) => left.locant - right.locant
    || left.configuration.localeCompare(right.configuration));
  if (!descriptors.length) return constitutionalName;
  const prefix = descriptors
    .map((descriptor) => `${descriptor.locant}${descriptor.configuration}`)
    .join(",");
  if (constitutionalName.startsWith("ácido ")) {
    return `ácido (${prefix})-${constitutionalName.slice("ácido ".length)}`;
  }
  return `(${prefix})-${constitutionalName}`;
}

export function getAromaticStereochemicalNameOptions(
  technicalName: string,
  family: string,
): AromaticStereochemicalNameOptions | null {
  if (family !== "aromatic") return null;

  const directMatch = /^\(((?:\d+[EZ])(?:,\d+[EZ])*)\)-(.+)$/.exec(technicalName);
  if (directMatch) {
    return {
      standardName: directMatch[2],
      technicalName,
      descriptors: directMatch[1].split(","),
    };
  }

  const acidMatch = /^ácido \(((?:\d+[EZ])(?:,\d+[EZ])*)\)-(.+)$/.exec(technicalName);
  if (!acidMatch) return null;
  return {
    standardName: `ácido ${acidMatch[2]}`,
    technicalName,
    descriptors: acidMatch[1].split(","),
  };
}
