import { heteroatomEvidence, heteroatomRoleExplanation } from "./heteroatom-pedagogy.ts";
import { attachedCarbonTopology } from "./attached-carbon-topology.ts";
import { englishIupacRoot, IUPAC_ROOTS } from "./iupac-prefixes.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";
import type { PriorityReasoningStep } from "./reasoning-derivation-adapter.ts";
import type { ReasoningNameLinkPart } from "./reasoning-name-links.ts";
import type { ReasoningNameFragment } from "./reasoning-name-fragments.ts";
import { reasoningFragmentId, type ReasoningVisualTarget } from "./reasoning-visual-targets.ts";

type Language = "en" | "es";
type Purpose = "name-component" | "naming-decision" | "chemical-evidence" | "unresolved";
// Retained parent names in the existing monocyclic registry. The remaining
// entries use systematic Hantzsch–Widman names.
const retainedMonocyclicParents = new Set([
  "pyrrole", "furan", "thiophene", "pyridine", "pyrrolidine", "piperidine",
  "tetrahydrofuran", "tetrahydropyran", "morpholine",
]);

export function isRetainedMonocyclicParent(registryId: string) {
  return retainedMonocyclicParents.has(registryId);
}

export type ProjectedReasoningStep = PriorityReasoningStep & {
  purpose: Purpose;
  chemicalExplanation?: string;
  chemicalFragments?: ReasoningNameFragment;
};

function fragmentsOf(step: PriorityReasoningStep) {
  return step.fragments ? [step.fragments, ...step.fragments.additionalFragments ?? []] : [];
}

function pack(parts: readonly ReasoningNameFragment[]) {
  return parts.length ? { ...parts[0], additionalFragments: parts.slice(1) } : undefined;
}

function targetKey(target: ReasoningVisualTarget) {
  return JSON.stringify([
    [...target.atomIds].sort((a, b) => a - b),
    target.bondIds.map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort(),
    target.locants.map(([atom, locant]) => [atom, String(locant)]).sort(),
  ]);
}

/** The existing route owns the evidence and coverage. This projection owns
 * disclosure, short explanations, and a unique set of presentation anchors. */
export function projectNameConstruction({ steps, links, name, graph, language, allowEster, decisions = [], foldEquivalentNumbering = false }: {
  steps: readonly PriorityReasoningStep[];
  links: readonly ReasoningNameLinkPart[];
  name: string;
  graph: GeneratedMolecule;
  language: Language;
  allowEster: boolean;
  decisions?: readonly PedagogicalDecision[];
  foldEquivalentNumbering?: boolean;
}): { steps: ProjectedReasoningStep[]; links: ReasoningNameLinkPart[] } {
  const counts = new Map<string, number>();
  for (const step of steps) counts.set(step.number, (counts.get(step.number) ?? 0) + 1);
  // A repeated producer number does not identify an owner. Do not reuse the
  // shared fragment dictionary or route a link to an arbitrary occurrence.
  const safeLinks = links.map<ReasoningNameLinkPart>(link => {
    if (link.stepNumber && counts.get(link.stepNumber) !== 1) return { text: link.text };
    return { ...link, relatedStepNumbers: link.relatedStepNumbers?.filter(number => counts.get(number) === 1) };
  });
  const evidenceSentences = [...new Set(heteroatomEvidence(graph).map(role => heteroatomRoleExplanation(role, language)))];
  const citedLocants = safeLinks.some(link => link.stepNumber && /(?:\d|\bN)(?:[a-z]?[-,]|$)/.test(link.text));
  const written = (part: ReasoningNameFragment) => {
    const at = part.start ?? name.indexOf(part.text);
    return !part.structuralReference && Boolean(part.text) && at >= 0
      && name.slice(at, at + part.text.length) === part.text
      && (part.start !== undefined || name.lastIndexOf(part.text) === at);
  };
  const projected = steps.map((step, index): ProjectedReasoningStep => {
    if (counts.get(step.number)! > 1) return {
      ...step, number: `ambiguous-${index + 1}`, target: undefined, fragments: undefined,
      fragmentTargets: {}, controlAliases: undefined, parentComparison: undefined, componentIds: [], purpose: "unresolved",
    };
    const owned = safeLinks.filter(link => link.stepNumber === step.number);
    const parts = fragmentsOf(step);
    const stepDecisions = decisions.filter(decision => step.decisionIds?.includes(decision.id));
    const explainsPlacement = stepDecisions.some(decision => decision.kind === "attachment-locants"
      && decision.nameFragments.length > 0);
    // A written component or stereochemical decision can depend on numbering
    // even when no dock interval belongs directly to the numbering step.
    const required = decisions.some(d => (d.nameFragments.length || d.kind === "absolute-stereochemistry"
      || d.kind === "relative-stereochemistry") && d.dependsOn?.some(id => step.decisionIds?.includes(id)));
    // Older producers did not annotate omission decisions.
    const explainsOmission = step.explainsOmittedLocant
      ?? /(?:localizador|locant)\s+\d+[^.]{0,100}(?:omit|omitted)/i.test(step.explanation);
    const supportNumbering = step.semanticRole === "numbering"
      && (!foldEquivalentNumbering || !step.orientationTie
        && !step.numberingDecisions?.some(d=>d.result==="criterion-decisive"))
      && !citedLocants && !owned.length
      && !explainsPlacement && !required && !explainsOmission
      && !parts.some(part => part.controlPresentation?.category === "written-locant")
      && !stepDecisions.some(d => d.kind === "conventional-numbering" && d.locants.length);
    const purpose: Purpose = supportNumbering ? "chemical-evidence"
      : step.source === "structural" ? "unresolved" : owned.length ? "name-component" : "naming-decision";
    const chemical: ReasoningNameFragment[] = [];
    const primary: ReasoningNameFragment[] = [];
    const seen = new Map<string, string>();
    const controlAliases = { ...step.controlAliases };
    const citesNitrogen = owned.some(link => /^N(?:[,\-]|$)/.test(link.text));
    for (const part of parts) {
      const id = reasoningFragmentId(step.number, part);
      const target = step.fragmentTargets[id];
      // Scope-bearing controls keep their hierarchy. Scope is part of the
      // teaching point even when two controls happen to share atoms.
      const structural = !part.controlPresentation && (part.structuralReference === "local-structural-role"
        || part.structuralReference === "cip-priority-branch"
        || part.structuralReference === "functional-nitrogen" && !citesNitrogen
        || part.semanticId === "purine-fusion" || part.semanticId === "purine-nitrogens"
        || part.semanticId?.startsWith("fused-group:"));
      const group = structural && !supportNumbering ? chemical : primary;
      if (target && !part.explanation && !part.controlPresentation) {
        const key = `${structural}:${part.semanticId ?? ""}:${part.numberingScope ?? ""}:${stepDecisions.map(d=>d.id).sort().join(",")}:${targetKey(target)}`;
        const existing = seen.get(key);
        if (existing && !written(part)) {
          controlAliases[id] = existing;
          continue;
        }
        seen.set(key, id);
      }
      group.push(part);
    }
    const chemicalText = supportNumbering ? [] : evidenceSentences.filter(text => step.explanation.includes(text));
    let explanation = chemicalText.reduce((value, text) => value.replace(text, ""), step.explanation).trim();
    if (step.nameExplanation && step.nameExplanation !== explanation) {
      if (explanation && !step.nameExplanation.includes(explanation)) chemicalText.push(explanation);
      explanation = step.nameExplanation;
    }
    const attachmentDetails = stepDecisions.filter(decision => decision.rule === "locant-of-numbered-parent-end-of-attachment"
      && stepDecisions.some(summary => summary.kind === "attachment-locants" && summary.id !== decision.id
        && summary.locants.length > 1 && decision.locants.every(locant => summary.locants.includes(locant))));
    for (const detail of attachmentDetails) {
      const text = detail.explanation[language];
      if (explanation.includes(text)) {
        explanation = explanation.replace(text, "").replace(/ {2,}/g, " ").trim();
        chemicalText.push(text);
      }
    }
    if (step.semanticRole === "stereo") {
      for (const decision of step.tetrahedralDecisions ?? []) {
        const full = decision.explanation[language];
        if (!explanation.includes(full)) continue;
        const end = full.lastIndexOf(". ", full.length - 2);
        if (end < 0) continue;
        const location = full.split(language === "en" ? " is stereogenic" : " es estereogénico")[0];
        const conclusion = full.slice(end + 2);
        explanation = explanation.replace(full, `${location}. ${conclusion}`);
        chemicalText.push(full);
      }
      for (const { decision } of step.doubleBondUnits ?? []) {
        const full = decision?.explanation[language];
        if (!full || !explanation.includes(full)) continue;
        const end = full.lastIndexOf(". ", full.length - 2);
        if (end < 0) continue;
        explanation = explanation.replace(full, `${full.slice(0, full.indexOf(". ") + 1)} ${full.slice(end + 2)}`);
        chemicalText.push(full);
      }
    }
    return {
      ...step, purpose, explanation, chemicalExplanation: chemicalText.join(" ") || undefined,
      fragments: pack(primary), chemicalFragments: pack(chemical), controlAliases,
      // Prefer explicit controls to a second button with the identical target.
      target: step.target && primary.some(part => {
        const target = step.fragmentTargets[reasoningFragmentId(step.number, part)];
        return target && part.controlPresentation?.level !== "secondary" && part.controlPresentation?.level !== "complementary"
          && targetKey(target) === targetKey(step.target!);
      }) ? undefined : step.target,
    };
  });
  // A verified reversal can be taught with the parent while its controls and
  // comparison remain available as chemical evidence. Never move a step that
  // owns a written-name link or a decisive numbering decision.
  if (foldEquivalentNumbering) {
    const parent=projected.find(s=>s.source==="local" && s.semanticRole==="parent");
    if(parent) for(const step of projected) {
      const criteria=step.numberingDecisions ?? [];
      const comparisonVerified=criteria.length>0 && criteria.every(decision=>{
        if(decision.verification!=="verified" || decision.kind!=="numbering-orientation" || decision.result!=="criterion-tie"
          || decision.numberingScope!=="parent" || !decision.locants.length || !decision.atomIds.length
          || decision.nameFragments?.length || decision.componentBindings?.length
          || decision.atomIds.some(id=>!graph.atoms.some(atom=>atom.id===id))
          || decision.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)))return false;
        return decision.locants.every(locant=>safeLinks.some(link=>{
          if(!link.stepNumber || link.stepNumber===step.number)return false;
          // A locant for another feature at the same atom is not proof of
          // the criterion being explained. Other criteria remain visible
          // until their own written-component bindings are available.
          if(decision.id==="numbering.principal-function") {
            if(!link.contributions?.some(c=>c.role==="suffix"
              && c.atomIds?.some(id=>decision.atomIds.includes(id))))return false;
          } else if(decision.id==="numbering.multiple-bonds") {
            if(!link.semanticId?.startsWith("unsaturation:"))return false;
          } else return false;
          const numbers=link.text.match(/\d+/g)?.map(Number) ?? [];
          if(typeof locant!=="number" || !numbers.includes(locant))return false;
          const atoms=[...link.atomIds??[],...link.contributions?.flatMap(c=>c.atomIds??[])??[]];
          if(!decision.atomIds.some(id=>atoms.includes(id)))return false;
          if(decision.bondIds.length && !decision.bondIds.some(([a,b])=>link.bondIds?.some(([x,y])=>
            a===x&&b===y||a===y&&b===x)))return false;
          return Boolean(link.relatedStepNumbers?.includes(step.number) || link.locant===locant);
        }));
      });
      if(step.source!=="local" || step.semanticRole!=="numbering" || step.orientationTie!=="equivalent"
        || !step.numberingComparisonComplete
        || !comparisonVerified || safeLinks.some(link=>link.stepNumber===step.number)
        || fragmentsOf(step).some(part=>part.kind!=="numbering")) continue;
      const summary=step.nameExplanation ?? step.explanation;
      if(summary && !parent.explanation.includes(summary)) parent.explanation += " "+summary;
      step.purpose="chemical-evidence";
    }
  }
  const ester = allowEster ? projectSimpleEster(projected, name, graph, language) : null;
  if (ester) return ester;
  if (projected.length && projected.every(step => step.source === "structural")) {
    const en = language === "en";
    const unresolved: ProjectedReasoningStep = { number: "unresolved-name", purpose: "unresolved", source: "structural",
      title: en ? "Name construction is unverified" : "Construcción del nombre sin verificar",
      explanation: en ? "The chemical details describe the structure. The available evidence does not establish how its name is constructed."
        : "Los detalles químicos describen la estructura. La evidencia disponible no permite justificar cómo se construye su nombre.",
      componentIds: [], fragmentTargets: {} };
    return { steps: [unresolved, ...projected.map(step => ({ ...step, purpose: "chemical-evidence" as const }))], links: safeLinks };
  }
  return { steps: projected, links: safeLinks };
}

/** Teach the two parts of an ester only when the existing route supplied both
 * regions and their chemical identity agrees with the two written components.
 * Substitution, unsaturation and additional groups keep their source lesson. */
function projectSimpleEster(steps: ProjectedReasoningStep[], name: string, graph: GeneratedMolecule, language: Language) {
  const en = language === "en";
  const esterRoles = heteroatomEvidence(graph).filter(role => role.role === "ester");
  if (esterRoles.length !== 1) return null;
  const role = esterRoles[0];
  let owner = steps.find(step => {
    const parts = step.chemicalFragments ? [step.chemicalFragments, ...step.chemicalFragments.additionalFragments ?? []] : [];
    return parts.some(part => part.semanticId === `coverage:acyl:${role.center}`);
  });
  // Some local routes have no written ester components. Build candidate
  // regions from connectivity and accept them only after the same complete
  // graph and literal-name checks below.
  const hasMappedParts=owner?.chemicalFragments && [
    owner.chemicalFragments,...owner.chemicalFragments.additionalFragments??[]].some(p=>
      p.semanticId===`coverage:acyl:${role.center}`) && [
    owner.chemicalFragments,...owner.chemicalFragments.additionalFragments??[]].some(p=>
      p.semanticId?.startsWith("coverage:organic:"));
  if (!owner?.chemicalFragments || owner.source==="structural" || !hasMappedParts) {
    const element=(id:number)=>graph.atoms.find(a=>a.id===id)?.element??"C";
    const linker=role.atomIds.find(id=>element(id)==="O" &&
      graph.bonds.filter(([a,b])=>a===id||b===id).length===2);
    const organicRoot=linker===undefined?undefined:graph.bonds
      .filter(([a,b])=>a===linker||b===linker).map(([a,b])=>a===linker?b:a)
      .find(id=>id!==role.center);
    const acid=attachedCarbonTopology(graph,role.center);
    const organic=organicRoot===undefined?null:attachedCarbonTopology(graph,organicRoot);
    const oxo=role.atomIds.find(id=>element(id)==="O"&&id!==linker);
    if(linker===undefined||oxo===undefined||!acid||!organic)return null;
    // The additional route covers an aromatic acyl group and an O-bound
    // phenyl group. Other structural-only lessons retain their limitations.
    if(!organic.phenyl || !graph.rings?.some(r=>r.kind==="aromatic" && r.atomIds.length===6
      && r.atomIds.every(id=>acid.ids.has(id))))return null;
    const boundary=graph.bonds.filter(([a,b])=>acid.ids.has(a)!==acid.ids.has(b));
    if(boundary.length!==2 || !boundary.every(([a,b])=>
      (a===role.center||b===role.center) && (a===linker||b===linker||a===oxo||b===oxo)))return null;
    const makePart=(semanticId:string,atomIds:number[]):ReasoningNameFragment=>({
      semanticId,text:"",kind:"substituent",label:"",atomIds});
    const acylIds=[...acid.ids,oxo], organicIds=[...organic.ids];
    const a=makePart(`coverage:acyl:${role.center}`,acylIds);
    const o=makePart(`coverage:organic:${organicRoot}`,organicIds);
    const target=(atomIds:number[]):ReasoningVisualTarget=>({stepNumber:"ester-local",atomIds,
      bondIds:graph.bonds.filter(([x,y])=>atomIds.includes(x)&&atomIds.includes(y)).map(([x,y])=>[x,y]),locants:[]});
    owner={number:"ester-local",title:"",explanation:"",purpose:"naming-decision",source:"local",
      componentIds:[],fragmentTargets:{[reasoningFragmentId("ester-local",a)]:target(acylIds),
        [reasoningFragmentId("ester-local",o)]:target(organicIds)},
      chemicalFragments:{...a,additionalFragments:[o]}};
  }
  const parts = [owner.chemicalFragments!, ...owner.chemicalFragments!.additionalFragments ?? []]
    .filter((part):part is ReasoningNameFragment=>Boolean(part));
  const acyl = parts.find(part => part.semanticId === `coverage:acyl:${role.center}`);
  const organic = parts.find(part => part.semanticId?.startsWith("coverage:organic:"));
  if (!acyl?.atomIds || !organic?.atomIds) return null;
  if (![acyl, organic].every(part => owner.fragmentTargets[reasoningFragmentId(owner.number, part)])) return null;
  const element = (id: number) => graph.atoms.find(atom => atom.id === id)?.element ?? "C";
  const acidCarbons = acyl.atomIds.filter(id => element(id) === "C");
  const organicCarbons = organic.atomIds.filter(id => element(id) === "C");
  const carbonPath = (ids: readonly number[], root: number) => {
    const bonds = graph.bonds.filter(([a, b]) => ids.includes(a) && ids.includes(b));
    return ids.includes(root) && bonds.length === ids.length - 1 && bonds.every(bond => (bond[2] ?? 1) === 1)
      && ids.every(id => bonds.filter(([a, b]) => a === id || b === id).length <= (id === root ? 1 : 2));
  };
  const joiningBond = role.bondIds.find(([a, b]) => organicCarbons.includes(a) || organicCarbons.includes(b));
  const root = joiningBond?.find(id => organicCarbons.includes(id));
  const acidOxygen = acyl.atomIds.filter(id => element(id) === "O");
  const branch = root === undefined ? null : attachedCarbonTopology(graph, root);
  const propanTwo=Boolean(branch?.acyclic && branch.saturated && branch.ids.size===3
    && graph.bonds.filter(([a,b])=>(a===root && branch.ids.has(b))||(b===root && branch.ids.has(a))).length===2);
  if (!branch || (!branch.linearAlkyl && !branch.phenyl && !propanTwo) || branch.ids.size !== organicCarbons.length
    || !organicCarbons.every(id => branch.ids.has(id)) || !role.atomIds.some(id => branch.attachedOnlyTo(id))
    || organicCarbons.length !== organic.atomIds.length || acidOxygen.length !== 1
    || acidCarbons.length + 1 !== acyl.atomIds.length
    || new Set([...acyl.atomIds, ...organic.atomIds, ...role.atomIds]).size !== graph.atoms.length) return null;
  const aromatic = acidCarbons.length === 7 && graph.rings?.some(ring => ring.kind === "aromatic"
    && ring.atomIds.length === 6 && ring.atomIds.every(id => acidCarbons.includes(id) && id !== role.center));
  if (!aromatic && !carbonPath(acidCarbons, role.center)) return null;
  const match = en ? /^(\p{L}[\p{L}\d-]*) (\p{L}[\p{L}\d-]*)$/u.exec(name)
    : /^(\p{L}[\p{L}\d-]*) de (\p{L}[\p{L}\d-]*)$/u.exec(name);
  const acid = match?.[en ? 2 : 1], alkyl = match?.[en ? 1 : 2];
  if (!acid || !alkyl) return null;
  const rootText = (count: number) => en ? englishIupacRoot(IUPAC_ROOTS[count] ?? "") : IUPAC_ROOTS[count];
  const organicRoot = rootText(organicCarbons.length);
  const acidRoot = rootText(acidCarbons.length);
  const acetate = !aromatic && acidCarbons.length === 2 && acid === (en ? "acetate" : "acetato");
  const phenyl=Boolean(branch.phenyl);
  const organicName=propanTwo?(en?"propan-2-yl":"propan-2-ilo")
    :phenyl?(en?"phenyl":"fenilo"):organicRoot+(en?"yl":"ilo");
  if ((!phenyl && !organicRoot) || alkyl !== organicName
    || !(acetate || (aromatic ? acid === (en ? "benzoate" : "benzoato") : acidRoot && acid === acidRoot + (en ? "anoate" : "anoato")))) return null;
  const acidText = acetate ? (en
    ? "The acid-derived portion has two carbons and comes from acetic acid. Its retained ester component is acetate (systematic: ethanoate)."
    : "La porción derivada del ácido tiene dos carbonos y procede del ácido acético. Su componente retenido en el éster es acetato (sistemático: etanoato).")
    : aromatic ? (en
      ? "The carbonyl carbon is bonded directly to a benzene ring. This portion comes from benzoic acid, which gives the retained ester component benzoate."
      : "El carbono carbonílico está unido directamente a un anillo de benceno. Esta porción procede del ácido benzoico, que aporta el componente retenido benzoato.")
      : en ? `The acid-derived chain contains ${acidCarbons.length} carbons, including the carbonyl carbon. The stem ${acidRoot}an- combines with -oate to give ${acid}.`
        : `La cadena derivada del ácido contiene ${acidCarbons.length} carbonos, incluido el carbono carbonílico. El tema ${acidRoot}an- se combina con -oato para dar ${acid}.`;
  const n = organicCarbons.length;
  const organicText = propanTwo ? (en
    ? "The linking oxygen is bonded to the middle carbon of a three-carbon chain. This gives propan-2-yl."
    : "El oxígeno de enlace se une al carbono central de una cadena de tres carbonos. Esto da propan-2-ilo.")
    : phenyl ? (en
    ? "The ester oxygen is bonded directly to an aromatic benzene carbon. This oxygen-bound group contributes phenyl to the name."
    : "El oxígeno del éster está unido directamente a un carbono del anillo aromático. Este grupo aporta fenilo al nombre.")
    : en
    ? `The oxygen is bonded to a straight-chain group with ${n === 1 ? "one carbon" : `${n} carbons`}. This alkyl group is ${alkyl}.`
    : `El oxígeno está unido a un grupo lineal de ${n === 1 ? "un carbono" : `${n} carbonos`}. Este grupo alquilo se llama ${alkyl}.`;
  const alkylComponent = en ? alkyl : `de ${alkyl}`;
  const component = (number: string, title: string, explanation: string, part: ReasoningNameFragment): ProjectedReasoningStep => {
    const target = owner.fragmentTargets[reasoningFragmentId(owner.number, part)];
    // These are presentation steps over the existing evidence, with a single
    // consistent target for the step button and dock link.
    return { number, title, explanation, purpose: "name-component", source: owner.source,
      componentIds: [], fragmentTargets: {}, target: { ...target, stepNumber: number, fragmentId: undefined } };
  };
  const acidStep = component("ester-acid", en ? "Identify the acid-derived portion" : "Identificar la porción derivada del ácido", acidText, acyl);
  const organicStep = component("ester-organyl", en ? "Identify the group attached to oxygen" : "Identificar el grupo unido al oxígeno", organicText, organic);
  const functionStep: ProjectedReasoningStep = {
    ...owner, title: en ? "Identify the principal group" : "Identificar la función principal",
    purpose: "naming-decision",
    explanation: en ? "The carbonyl carbon is bonded to the linking oxygen in –C(=O)–O–, identifying an ester." : "El carbono carbonílico está unido al oxígeno de enlace en –C(=O)–O–, lo que identifica un éster.",
    advancedExplanation: owner.advancedExplanation || (en
      ? "IUPAC P-65.6.3.3.1. An ester name combines the organyl group with the acid-derived component."
      : "IUPAC P-65.6.3.3.1. El nombre del éster combina el grupo orgánico con el componente derivado del ácido."),
    chemicalExplanation: heteroatomRoleExplanation(role, language),
    chemicalFragments: pack(parts.filter(part => part !== acyl && part !== organic)),
    fragments: undefined,
    target: { stepNumber: owner.number, atomIds: [...new Set(role.bondIds.flat())], bondIds: role.bondIds, locants: [] },
  };
  const assembly: ProjectedReasoningStep = { number: "ester-assembly", purpose: "naming-decision", source: owner.source,
    componentIds: [], fragmentTargets: {}, title: en ? "Assemble the name" : "Construir el nombre",
    explanation: en ? `Cite ${alkyl} first and ${acid} second to obtain ${name}.`
      : `Cita primero ${acid} y añade ${alkylComponent} para obtener ${name}.` };
  const first = en ? organicStep : acidStep, second = en ? acidStep : organicStep;
  const supportingSteps = steps.filter(step => step !== owner).map(step => ({
    ...step,
    purpose: "chemical-evidence" as const,
    // The source carbon-count lesson can cite the systematic stem even when
    // this active name uses acetate. Keep that stem scoped to its alternative.
    explanation: acetate && step.semanticRole === "parent" ? (en
      ? "The carbonyl carbon and its attached methyl carbon make up the two-carbon acid-derived chain. The stem ethan- belongs to the systematic alternative ethanoate."
      : "El carbono carbonílico y el del metilo unido a él forman la cadena de dos carbonos derivada del ácido. El tema etan- corresponde a la alternativa sistemática etanoato.")
      : step.explanation,
  }));
  return {
    steps: [functionStep, acidStep, organicStep, assembly, ...supportingSteps],
    links: [{ text: en ? alkyl : acid, stepNumber: first.number }, { text: " " },
      { text: en ? acid : alkylComponent, stepNumber: second.number }],
  };
}
