import { describeAcyclicPriority } from "./acyclic-cip-comparison.ts";
import type { DoubleBondLigandEvidence, DoubleBondUnitEvidence } from "./double-bond-stereochemistry.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";

export type DoubleBondNumberingScope = { id: string; locant: number; written?: { text: string; start: number };
  attachment?: { parentAtomId: number; rootAtomId: number; substituentName: string } };
export type PedagogicalDoubleBond = { unit: DoubleBondUnitEvidence; scope?: DoubleBondNumberingScope; decision?: PedagogicalDecision };
type Language = "en" | "es";
type LigandLabel = (end: number, ligand: DoubleBondLigandEvidence, language: Language) => string;
const symbols: Record<number,string> = {1:"H",6:"C",7:"N",8:"O",9:"F",16:"S",17:"Cl",35:"Br",53:"I"};

export function doubleBondEndpointLabel(unit: DoubleBondUnitEvidence, index: number, language: Language,
  scope?: DoubleBondNumberingScope) {
  if (scope?.id === "substituent-attachment" && scope.attachment) return unit.atomIds[index] === scope.attachment.parentAtomId
    ? language === "en" ? `C${scope.locant} of the main chain` : `C${scope.locant} de la cadena principal`
    : language === "en" ? `attachment carbon of ${scope.attachment.substituentName} (C1)` : `carbono de unión del sustituyente ${scope.attachment.substituentName} (C1)`;
  if (scope) return scope.id === "parent" ? `C${scope.locant+index}`
    : language === "en" ? `substituent C${scope.locant+index}` : `C${scope.locant+index} del sustituyente`;
  return language === "en" ? `carbon atom ${unit.atomIds[index]}` : `átomo de carbono ${unit.atomIds[index]}`;
}

export function explainDoubleBond(unit: DoubleBondUnitEvidence, language: Language, label: LigandLabel, scope?: DoubleBondNumberingScope) {
  const en = language === "en";
  const title = scope?.id === "substituent-attachment"
    ? en ? `C=C attachment at C${scope.locant} of the main chain` : `Enlace de unión C=C en C${scope.locant} de la cadena principal`
    : scope?.id === "parent" ? `C${scope.locant}=C${scope.locant+1}`
    : en ? `C=C bond (${unit.atomIds.join("–")})` : `Enlace C=C (${unit.atomIds.join("–")})`;
  const endLabels = unit.ends.map((_,i) => doubleBondEndpointLabel(unit,i,language,scope));
  const sides = unit.ends.map((end,i) => {
    const names = end.ligands.map(ligand => label(end.atomId,ligand,language));
    if (end.equivalent) return en ? `At ${endLabels[i]} both ligands are equivalent (${names.join(" and ")}).`
      : `En ${endLabels[i]} los dos ligandos son equivalentes (${names.join(" y ")}).`;
    const higher = end.comparison?.higher;
    return higher === undefined ? `${endLabels[i]}: ${names.join(en ? " and " : " y ")}.`
      : `${endLabels[i]}: ${names[higher]} > ${names[1-higher]}.`;
  });
  if (unit.state === "nonstereogenic") return [en ? `${title} has no E/Z stereogenicity.`
    : `${title} no presenta estereogenicidad E/Z.`, ...sides].join(" ");
  if (unit.state === "limited") {
    const priorityLimit = unit.ends.some(end => !end.comparison) ? en
      ? "The available evidence does not establish both ligand priorities."
      : "La evidencia disponible no permite fundamentar ambas prioridades." : "";
    const geometry = unit.configuration
      ? en ? `The specified molecular geometry gives the existing assignment ${unit.configuration}.`
        : `La geometría molecular está especificada y la asignación disponible es ${unit.configuration}.`
      : unit.configurationSpecified
        ? en ? "The specified geometry cannot be resolved to an E/Z descriptor here."
          : "La geometría especificada no permite resolver aquí un descriptor E/Z."
        : en ? "The configuration remains unspecified." : "La configuración sigue sin especificar.";
    return [`${title}.`,...sides,priorityLimit,geometry].filter(Boolean).join(" ");
  }
  const configuration = unit.state === "unspecified"
    ? en ? "The configuration is unspecified, so no E/Z descriptor is assigned."
      : "La configuración está sin especificar, por lo que no se asigna un descriptor E/Z."
    : en ? `The higher-priority ligands are on ${unit.relationship === "same" ? "the same side" : "opposite sides"}, giving ${unit.configuration}.`
      : `Los ligandos prioritarios quedan ${unit.relationship === "same" ? "del mismo lado" : "en lados opuestos"}, lo que da ${unit.configuration}.`;
  return [en ? `${title} is stereogenic because the two ligands differ at each end.`
    : `${title} es estereogénico porque los dos ligandos de cada extremo son distintos.`, ...sides, configuration].join(" ");
}

export function doubleBondDecision(unit: DoubleBondUnitEvidence, label: LigandLabel,
  scope?: DoubleBondNumberingScope): PedagogicalDecision | undefined {
  if (unit.state !== "specified" && unit.state !== "unspecified") return;
  const duplicates = unit.ends.some(end => end.comparison?.deep?.duplicates || end.comparison?.sphere === 2 && end.ligands.some(ligand => ligand.duplicatesInSecondSphere));
  const hydrogenPair = unit.ends.every(end => end.ligands.some(ligand => ligand.atomId === null));
  const ringPaths=unit.ends.some(end=>end.comparison?.ringPaths);
  const rules = ["P-92.2.1", ...(unit.ends.some(end=>end.comparison?.deep) ? ["P-92.1.4","P-92.1.5","P-92.1.6"] : []), ...(ringPaths ? ["P-92.1.4.3"] : []), ...(duplicates ? ["P-92.1.4.2"] : []),
    unit.state === "specified" ? "P-92.4.1" : "P-91.2.1.2.1", "P-93.4.2.1.1"];
  const why = (language: Language) => {
    const en = language === "en";
    const comparisons = unit.ends.map((end,i) => {
      const {higher,sphere,position,higherAtomicNumber,lowerAtomicNumber} = end.comparison!;
      const pairs = [end.ligands[higher],end.ligands[1-higher]!];
      const lists = pairs.map(item => "[" + item.spheres[1].map(n => symbols[n]).join(", ") + "]");
      const atoms = `${symbols[higherAtomicNumber]} (${higherAtomicNumber}) > ${symbols[lowerAtomicNumber]} (${lowerAtomicNumber})`;
      const endpoint = doubleBondEndpointLabel(unit,i,language,scope);
      if (end.comparison?.deep) return `${endpoint}. ${describeAcyclicPriority(end.comparison.deep,language)}`;
      return en ? `At ${endpoint}, ${sphere === 1 ? "the directly attached atoms differ" :
        `the directly attached atoms tie, so the second sphere compares ${lists.join(" with ")} and first differs at position ${position+1}`}. The atomic numbers decide: ${atoms}.`
        : `En ${endpoint}, ${sphere === 1 ? "difieren los átomos unidos directamente" :
          `los átomos unidos directamente empatan y la segunda esfera compara ${lists.join(" con ")}, con la primera diferencia en la posición ${position+1}`}. Deciden los números atómicos: ${atoms}.`;
    });
    const relative = hydrogenPair
      ? unit.configuration
        ? en ? `General nomenclature can describe the two hydrogens as ${unit.configuration === "Z" ? "cis (same side)" : "trans (opposite sides)"}. E/Z refers to the higher-priority ligands.`
          : `En nomenclatura general, los dos hidrógenos quedan ${unit.configuration === "Z" ? "cis (del mismo lado)" : "trans (en lados opuestos)"}. E/Z compara los ligandos prioritarios.`
        : en ? "General nomenclature uses cis/trans for the relative position of the two hydrogens when known."
          : "La nomenclatura general usa cis/trans para la posición relativa de los dos hidrógenos cuando se conoce."
      : en ? "General cis/trans nomenclature requires one hydrogen at each end. Here at least one end has two non-hydrogen ligands. The editor can compare the relative positions of another pair of reference groups."
        : "La nomenclatura general cis/trans requiere un hidrógeno en cada extremo. Aquí, al menos un extremo tiene dos ligandos distintos del hidrógeno. El editor permite comparar la posición relativa de otro par de grupos de referencia.";
    const unknown = unit.state === "unspecified" ? en
      ? "In a preferred name the Blue Book uses Ξ for unknown or unspecified configuration. OrgoRush leaves the visible name without a descriptor. The absence of E/Z gives no information about the proportions of isomers."
      : "En un nombre preferido, el Blue Book indica Ξ para la configuración desconocida o sin especificar. OrgoRush conserva el nombre visible sin descriptor. La ausencia de E/Z no indica las proporciones de los isómeros." : "";
    const duplicateText = duplicates ? en
      ? "Multiple bonds contribute duplicate nodes to the comparison. Those nodes do not represent additional atoms in the molecule."
      : "Los enlaces múltiples aportan nodos duplicados a la comparación. Esos nodos no representan átomos adicionales en la molécula." : "";
    const ringText=ringPaths ? en
      ? "The two ring paths are traced separately, each closing with a terminal copy of the starting atom."
      : "Las dos rutas del anillo se recorren por separado y cada cierre usa una copia terminal del átomo inicial." : "";
    return [...comparisons,ringText,duplicateText,relative,unknown].filter(Boolean).join(" ");
  };
  const ligands = unit.ends.flatMap(end => end.ligands);
  const [a,b] = unit.atomIds;
  return {
    id: `double-bond.${Math.min(a,b)}.${Math.max(a,b)}`, kind: "relative-stereochemistry", family: "double-bond-cip",
    rule: rules.join("; "), evidenceSource: "Independent alkene ligand spheres and explicitly configured molecular geometry",
    atomIds: [...new Set([...unit.atomIds,...ligands.flatMap(ligand => ligand.branchAtomIds)])],
    bondIds: [unit.atomIds,...ligands.flatMap(ligand => ligand.branchBondIds)],
    locants: scope ? [scope.locant] : [], numberingScope: scope?.id,
    result: unit.configuration ?? "unspecified",
    explanation: {en:explainDoubleBond(unit,"en",label,scope),es:explainDoubleBond(unit,"es",label,scope)},
    why: {en:why("en"),es:why("es")}, nameFragments: scope?.written ? [scope.written.text] : [],
    dependsOn: [], verification: "verified",
  };
}
