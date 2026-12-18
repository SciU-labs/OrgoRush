import { compareAcyclicLigands, describeAcyclicPriority, type AcyclicPriority } from "./acyclic-cip-comparison.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";
import type { TetrahedralCipPriority, TetrahedralCipPriorityEvidence } from "./double-bond-stereochemistry.ts";
import { configurationForTetrahedralPriorityOrder, type TetrahedralConfiguration } from "./tetrahedral-stereochemistry.ts";

type Bilingual = { en: string; es: string };
type Scope = { label: Bilingual; locant?: number; numberingScope?: string };
const elements: Record<number, [symbol: string, en: string, es: string]> = {
  1: ["H", "hydrogen", "hidrógeno"], 6: ["C", "carbon", "carbono"],
  7: ["N", "nitrogen", "nitrógeno"], 8: ["O", "oxygen", "oxígeno"],
  9: ["F", "fluorine", "flúor"], 16: ["S", "sulfur", "azufre"],
  17: ["Cl", "chlorine", "cloro"], 35: ["Br", "bromine", "bromo"], 53: ["I", "iodine", "yodo"],
};

function compareSphere(left: readonly number[], right: readonly number[]) {
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Use the established proximal comparisons and the rooted witnesses for deeper or cyclic ties.
 * The existing assignment remains the source of R/S. */
export function tetrahedralDecision(input: {
  graph: GeneratedMolecule;
  evidence: NonNullable<TetrahedralCipPriorityEvidence>;
  configuration?: TetrahedralConfiguration;
  center: Scope;
  ligandLabel: (ligand: TetrahedralCipPriority, language: keyof Bilingual) => string;
}): { decision: PedagogicalDecision; deepComparisons: Map<number,AcyclicPriority>; priorities: TetrahedralCipPriority[] } | undefined {
  const { graph, evidence, configuration, center, ligandLabel } = input;
  const centerId = evidence.centerAtomId;
  const atom = graph.atoms.find(item => item.id === centerId);
  if (!atom || (atom.element ?? "C") !== "C" || atom.charge || atom.tetrahedralParity !== configuration) return;
  const monocycle=evidence.monocycle;
  if (!monocycle && (evidence.rejoiningLigands || graph.rings?.some(ring => ring.atomIds.includes(centerId)))) return;
  const attached = graph.bonds.filter(([a,b]) => a === centerId || b === centerId);
  const roots = evidence.priorities.flatMap(p => p.atomId === null ? [] : [p.atomId]);
  if (evidence.priorities.length !== 4 || roots.length < 3 || new Set(roots).size !== roots.length
    || attached.length !== roots.length || attached.some(([a,b,order]) =>
      (order ?? 1) !== 1 || !roots.includes(a === centerId ? b : a))) return;
  const priorities = monocycle ? evidence.priorities : evidence.priorities.toSorted((a,b) =>
    b.sphereAtomicNumbers[0] - a.sphereAtomicNumbers[0] ||
    compareSphere(b.sphereAtomicNumbers[1], a.sphereAtomicNumbers[1])
  ).map((ligand,i) => ({ ...ligand, rank: i+1, firstDifference: undefined }));
  if (priorities.some((p,i)=>p.atomId !== evidence.priorities[i].atomId)) return;
  if (monocycle && configuration && configurationForTetrahedralPriorityOrder(graph,centerId,priorities.map(p=>p.atomId))!==configuration) return;
  const deepComparisons = new Map<number,AcyclicPriority>();
  const atomIds = [...new Set([centerId, ...priorities.flatMap(ligand => ligand.branchAtomIds)])];
  const bondIds = [...new Map(priorities.flatMap(ligand => ligand.branchBondIds)
    .map(([a,b])=>[a<b?`${a}:${b}`:`${b}:${a}`,[a,b] as [number,number]])).values()];
  if (bondIds.some(([a,b]) => !atomIds.includes(a) || !atomIds.includes(b)
    || !graph.bonds.some(([x,y]) => x===a&&y===b || x===b&&y===a))) return;
  const differences = priorities.slice(0,-1).map((ligand,i) => {
    const [leftRoot, leftNext] = ligand.sphereAtomicNumbers;
    const [rightRoot, rightNext] = priorities[i+1]!.sphereAtomicNumbers;
    if (leftRoot !== rightRoot) return { higher: leftRoot, lower: rightRoot };
    const first = leftNext.findIndex((value,j) => value !== rightNext[j]);
    if (first < 0 && leftNext.length === rightNext.length) {
      const proof = monocycle?.comparisons[i] ?? compareAcyclicLigands(graph,{center:centerId},[ligand.atomId,priorities[i+1].atomId]);
      if (proof.kind !== "priority" || proof.higher !== 0 || proof.depth <= 2) return;
      deepComparisons.set(i,proof);
      const z = (side:number) => proof.layers[side][proof.depth-1][proof.block]?.[proof.position]?.z ?? 0;
      return {higher:z(0),lower:z(1)};
    }
    if (first < 0 || !rightNext[first]) return;
    return { higher: leftNext[first]!, lower: rightNext[first]!, next: [leftNext, rightNext] };
  });
  if (differences.some(d => !d || d.higher <= d.lower || !elements[d.higher] || !elements[d.lower]
    || d.next?.some(list => list.some(z => !elements[z])))) return;

  const labels = (lang: keyof Bilingual) => priorities.map(p => ligandLabel(p,lang));
  const describe = (lang: keyof Bilingual) => {
    const display = labels(lang), location = center.label[lang];
    const rank = display.map((label,i) => `${i+1} ${label}`).join(" > ");
    const direction = configuration==="R" ? (lang==="en"?"clockwise":"horario") : (lang==="en"?"counterclockwise":"antihorario");
    return lang==="en"
      ? `${location} is stereogenic because its four ligands differ. CIP order: ${rank}. ${configuration
          ? `With priority 4 pointing away, 1 → 2 → 3 is ${direction} for the specified configuration ${configuration}.`
          : "The configuration is unspecified, so no R/S descriptor is assigned."}`
      : `${location} es estereogénico porque sus cuatro ligandos son distintos. Orden CIP: ${rank}. ${configuration
          ? `Con la prioridad 4 hacia atrás, 1 → 2 → 3 sigue un sentido ${direction} para la configuración ${configuration} especificada.`
          : "La configuración está sin especificar, por lo que no se asigna un descriptor R/S."}`;
  };
  const why = (lang: keyof Bilingual) => {
    const comparisons = differences.map((difference,i) => {
      if (monocycle && monocycle.ringRoots.includes(priorities[i].atomId!)
        && monocycle.ringRoots.includes(priorities[i+1].atomId!)) return "";
      const proof = deepComparisons.get(i);
      if (proof) return `${ligandLabel(priorities[i],lang)} > ${ligandLabel(priorities[i+1],lang)}. ${describeAcyclicPriority(proof,lang)}`;
      const { higher,lower,next } = difference!;
      const langIndex = lang==="en"?1:2;
      const high = elements[higher]![langIndex], low = elements[lower]![langIndex];
      const lists = next?.map(list => list.map(z => elements[z]![0]).join(", "));
      return lang==="en"
        ? `${i+1} ahead of ${i+2}: ${lists ? `the first atoms match, so compare [${lists[0]}] with [${lists[1]}] at the next bonds` : "the directly attached atoms differ"}. At the first difference, ${high} outranks ${low} (${higher} > ${lower}).`
        : `${i+1} antes de ${i+2}: ${lists ? `los primeros átomos coinciden y se comparan [${lists[0]}] y [${lists[1]}] en los enlaces siguientes` : "difieren los átomos unidos directamente"}. En la primera diferencia, ${high} tiene prioridad sobre ${low} (${higher} > ${lower}).`;
    });
    const configurationDetail = configuration
      ? (lang==="en"?"The sense of rotation comes from the specified arrangement in space.":"El sentido del recorrido procede de la disposición espacial especificada.")
      : (lang==="en"?"The priority order alone gives no spatial arrangement. In a preferred name, Ξ can indicate an unknown configuration."
        :"El orden de prioridad por sí solo no establece la disposición espacial. En un nombre preferido, Ξ puede indicar una configuración desconocida.");
    const duplicates = multipleAtComparedRoot
      ? (lang==="en"?"Multiple bonds are represented by duplicate atoms in the comparison."
        :"Los enlaces múltiples se representan mediante átomos duplicados en la comparación.")
      : "";
    const ringDetail=monocycle && (()=>{
      const {ringComparison,ringRoots}=monocycle;
      const route=ringRoots.map(id=>ligandLabel(priorities.find(p=>p.atomId===id)!,lang));
      const first=route[ringComparison.higher], second=route[1-ringComparison.higher];
      return lang==="en"
        ? `Both ring paths start with carbon. ${first} > ${second}. ${describeAcyclicPriority(ringComparison,lang)} Each path closes with a terminal copy of the center in the CIP digraph.`
        : `Ambas rutas del anillo empiezan en carbono. ${first} > ${second}. ${describeAcyclicPriority(ringComparison,lang)} Cada ruta se cierra con una copia terminal del centro en el digrafo CIP.`;
    })();
    return [`${center.label[lang]}.`,duplicates,ringDetail,...comparisons,configurationDetail].filter(Boolean).join(" ");
  };
  const multipleAtComparedRoot = [...deepComparisons.values()].some(p=>p.duplicates) || differences.some((difference,i) => difference?.next && [priorities[i],priorities[i+1]]
    .some(p => graph.bonds.some(([a,b,order]) => (a===p?.atomId || b===p?.atomId) && (order ?? 1)>1)));
  const rule = ["P-92.2.1", ...(deepComparisons.size || monocycle ? ["P-92.1.4","P-92.1.5","P-92.1.6"] : []),
    ...(monocycle ? ["P-92.1.4.3","P-92.2.1.3"] : []), ...(multipleAtComparedRoot ? ["P-92.1.4.2"] : []),
    configuration ? "P-92.1.2.1.1" : "P-91.2.1.2.1"].join("; ");
  return { priorities, deepComparisons, decision: {
    id: `tetrahedral.${centerId}`, kind: "absolute-stereochemistry", family: "tetrahedral-cip", rule,
    evidenceSource: "CIP ligand spheres and explicit tetrahedral configuration when present",
    atomIds, bondIds, locants: center.locant===undefined ? [] : [center.locant], numberingScope: center.numberingScope,
    result: configuration ?? "unspecified", explanation: { en: describe("en"), es: describe("es") },
    why: { en: why("en"), es: why("es") }, nameFragments: [], dependsOn: [], verification: "verified",
  } };
}
