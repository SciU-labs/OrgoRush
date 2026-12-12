/** Proposal for A3.6c.1. Experimental data contract; production has no dependency on it. */
type AtomId = number;
type Bond = readonly [AtomId, AtomId];
type Target = { atoms: readonly AtomId[]; bonds: readonly Bond[] };
type Unit = { kind: "tetrahedral"; center: AtomId } |
  { kind: "double-bond-end"; center: AtomId; otherEnd: AtomId };

type Origin =
  | { kind: "atom"; atom: AtomId }
  | { kind: "implicit-H"; parent: AtomId }
  | { kind: "duplicate"; reason: "multiple-bond" | "ring-closure";
      atom: AtomId; realOccurrence: string; creatingBond: Bond; rootDistanceOfRealOccurrence: number }
  | { kind: "phantom"; duplicateParent: string };

type Occurrence = {
  id: string; parent: string | null; rootLigand: "left" | "right";
  depth: number; origin: Origin; atomicNumber: number;
  /** Child blocks carry their parent's precedence. Entries within a tied block remain peers. */
  childBlocks: readonly (readonly string[])[];
};
type Difference = { rule: "1a" | "1b"; depth: number; peersBefore: readonly string[];
  occurrences: readonly [string,string]; values: readonly [number,number]; targets: Target };

type Result =
  | { kind: "priority"; higher: "left" | "right"; firstDifference: Difference }
  | { kind: "equal"; exhaustedRules: readonly string[]; identityWitness: readonly (readonly [AtomId,AtomId])[] }
  | { kind: "unresolved"; reason: string }
  | { kind: "resource-limit"; limit: "depth" | "occurrences" | "comparisons"; consumed: number }
  | { kind: "unsupported-rule"; rule: string };

export type CipComparisonEvidence = {
  profile: "blue-book-2013"; root: Unit; ligands: readonly [Origin,Origin];
  occurrences: readonly Occurrence[]; result: Result;
};
