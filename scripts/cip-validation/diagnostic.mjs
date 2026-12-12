import { isDeepStrictEqual } from "node:util";
import { moleculeFromSmiles } from "../../app/openchemlib-adapter.ts";
import { getTetrahedralStereoCenters } from "../../app/tetrahedral-stereochemistry.ts";
import { inspectDoubleBondUnit, inspectDoubleBondStereochemistry, inspectDoubleBondCipPriorities,
  inspectTetrahedralCipPriorities, isAromaticBond } from "../../app/double-bond-stereochemistry.ts";
import { tetrahedralDecision } from "../../app/tetrahedral-pedagogy.ts";
import { doubleBondDecision } from "../../app/double-bond-pedagogy.ts";

const edgeKey = (a,b) => [Math.min(a,b), Math.max(a,b)].join("-");
const label = () => "ligand"; // Only inspect the structured decision; never use label text as proof.

export function matchesTopology(graph, expected) {
  if (!expected || graph.atoms.length !== expected.elements.length || graph.bonds.length !== expected.bonds.length) return false;
  if (graph.atoms.some(a => (a.element ?? "C") !== expected.elements[a.id-1])) return false;
  const bonds = new Map(graph.bonds.map(([a,b,n]) =>
    [edgeKey(a,b), isAromaticBond(graph,a,b) ? "ar" : n ?? 1]));
  return expected.bonds.every(([a,b,n]) => bonds.get(edgeKey(a,b)) === n);
}

export function observeUnit(graph, unit) {
  if (unit.length === 2) {
    const [a,b] = unit;
    const inspected = inspectDoubleBondStereochemistry(graph,a,b);
    const evidence = inspectDoubleBondUnit(graph,a,b);
    const ranks = inspectDoubleBondCipPriorities(graph,a,b);
    const decision = evidence && doubleBondDecision(evidence,label);
    const marked = graph.bonds.find(([x,y]) => edgeKey(x,y) === edgeKey(a,b))?.[3];
    const equivalent = evidence?.ends.some(end => end.equivalent);
    return {obtained: equivalent ? "nonstereogenic" : marked && inspected.stereogenic ? inspected.configuration : null,
      priorities: ranks?.sides.map(side => side.map(p => p.atomId)) ?? null,
      pedagogicalPriorities: decision ? evidence.ends.map(end => {
        const high = end.comparison.higher;
        return [end.ligands[high].atomId, end.ligands[1-high].atomId];
      }) : null,
      deepOccurrences:evidence?.ends.reduce((sum,end)=>sum+(end.comparison?.deep?.occurrences ?? 0),0) ?? 0,
      proof: decision?.rule ?? null, equivalence: !!equivalent,
      depth: decision ? Math.max(...evidence.ends.map(end => end.comparison.sphere)) : null,
      endpointDepths: evidence?.ends.map(end => end.comparison?.sphere ?? null) ?? null};
  }
  const centerId = unit[0];
  const obtained = getTetrahedralStereoCenters(graph).find(c => c.atomId === centerId)?.configuration ?? null;
  const evidence = inspectTetrahedralCipPriorities(graph, centerId, true);
  const explained = evidence && tetrahedralDecision({graph, evidence, configuration: obtained ?? undefined,
    center: {label:{en:"center", es:"centro"}}, ligandLabel:label});
  const depths = explained?.priorities.slice(0,-1).map((p,i) =>
    explained.deepComparisons.get(i)?.depth ?? (p.sphereAtomicNumbers[0] === explained.priorities[i+1].sphereAtomicNumbers[0] ? 2 : 1));
  return {obtained, priorities:evidence ? [evidence.priorities.map(p => p.atomId)] : null,
    pedagogicalPriorities: explained ? [explained.priorities.map(p => p.atomId)] : null,
    deepOccurrences:explained ? [...explained.deepComparisons.values()].reduce((sum,p)=>sum+p.occurrences,0) : 0,
    proof:explained?.decision.rule ?? null, depth:depths ? Math.max(...depths) : null, equivalence:false};
}

export function verdict(test, observed) {
  if (test.unsupported) return "out-of-scope";
  if (!test.expected) return "unverifiable";
  if (!observed.obtained) return "unresolved";
  if (test.expected !== observed.obtained) return "incorrect-configuration";
  const ranksMatch = !test.priorities || isDeepStrictEqual(test.priorities,observed.priorities);
  if (test.expected === "nonstereogenic" && observed.equivalence) return "correct-sufficient";
  const explanationMatches = observed.pedagogicalPriorities && isDeepStrictEqual(observed.pedagogicalPriorities, observed.priorities);
  const proven = observed.proof && explanationMatches && test.rule === "1a" && ranksMatch &&
    (test.depth == null || test.depth === observed.depth);
  return proven ? "correct-sufficient" : "correct-incomplete";
}

function transformations(graph) {
  const id = n => 31 + n * 7;
  const shuffled = {...graph,
    atoms: graph.atoms.toReversed().map(a => ({...a, id:id(a.id),
      ...(a.tetrahedralBondTo != null ? {tetrahedralBondTo:id(a.tetrahedralBondTo)} : {})})),
    rings:graph.rings?.map(r => ({...r, atomIds:r.atomIds.map(id)})),
    bonds:graph.bonds.toReversed().map(([a,b,...rest]) => [id(b),id(a),...rest])};
  return [
    ["insertion-and-ids", shuffled, id, n => (n-31)/7],
    ["reflected-layout", {...graph, atoms:graph.atoms.map(a => ({...a,x:-a.x}))}, n=>n, n=>n]
  ];
}

export function evaluate(test, imported = moleculeFromSmiles(test.smiles), variants = true) {
  const row = {id:test.id, smiles:test.smiles, unit:test.unit, tags:test.tags ?? [], expected:test.expected, expectedPriorities:test.priorities ?? null,
    oracle:test.oracle, requiredRule:test.rule, expectedDepth:test.depth ?? null, witness:test.witness,
    obtained:null, priorities:null, proof:null, depth:null, invariance:null, limitations:[]};
  if (!imported.ok) return {...row, status:"import-error", limitations:[imported.error]};
  if (test.unsupported || !test.unit || ![1,2].includes(test.unit.length) ||
      !test.unit.every(id=>imported.molecule.atoms.some(atom=>atom.id===id)) ||
      (test.unit.length === 2 && !imported.molecule.bonds.some(([a,b,n])=> n===2 && edgeKey(a,b)===edgeKey(...test.unit))) ||
      !matchesTopology(imported.molecule,test.topology)) {
    return {...row,status:test.unsupported ? "out-of-scope" : "unverifiable",
      limitations:[test.unsupported || "Missing unit or unverified source-to-editor atom mapping"]};
  }
  const graph = imported.molecule;
  const observed = observeUnit(graph,test.unit);
  const status = verdict(test,observed);
  const invariance = variants ? Object.fromEntries(transformations(graph).map(([name,other,map,unmap]) => {
    const next = observeUnit(other,test.unit.map(map));
    for (const key of ["priorities","pedagogicalPriorities"]) {
      if (next[key]) next[key] = next[key].map(side => side.map(n => n === null ? null : unmap(n)));
    }
    return [name,isDeepStrictEqual(observed,next)];
  })) : null;
  const limitations = [];
  if (observed.proof && !isDeepStrictEqual(observed.pedagogicalPriorities,observed.priorities))
    limitations.push("Assignment inspector and pedagogical decision rank different ligand roots");
  if (!observed.proof && !observed.equivalence) limitations.push("No complete pedagogical comparison");
  if (test.priorities && !observed.priorities) limitations.push("No resolved ligand order");
  else if (test.priorities && !isDeepStrictEqual(test.priorities,observed.priorities)) limitations.push("Ranked roots disagree with reviewed order");
  if (test.depth && observed.depth && test.depth !== observed.depth) limitations.push("Decisive depth differs from reviewed witness");
  return {...row,...observed,status,limitations,invariance};
}

export function evaluateFixtures(fixtures) {
  const rows = fixtures.map(test => evaluate(test));
  for (const [i,test] of fixtures.entries()) {
    if (!test.equivalentTo) continue;
    const other = rows.find(row => row.id === test.equivalentTo);
    const row = rows[i];
    row.invariance ??= {};
    row.invariance.equivalentSmiles = !!other && row.obtained != null && row.obtained === other.obtained &&
      row.expected === other.expected && row.status === other.status && row.depth === other.depth &&
      isDeepStrictEqual(row.priorities,row.expectedPriorities) && isDeepStrictEqual(other.priorities,other.expectedPriorities);
  }
  return rows;
}
