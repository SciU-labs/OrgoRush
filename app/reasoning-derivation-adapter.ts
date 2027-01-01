import type { AppLanguage } from "./i18n.ts";
import { fixedNumberingDecision, mappedLocantDecision, mappedParentLocants, numberingDecisionRationale, prefixCitationExplanation, structuralLocantAssignmentDecision } from "./numbering-pedagogy.ts";
import { buildValidatedVisualNumbering } from "./visual-numbering.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import { analyzeStructuralEquivalence, type StructuralComponent, type StructuralDerivation } from "./structural-derivation.ts";
import type { AlphabeticalOrderPresentation } from "./reasoning-alphabetical-order.ts";
import { describeAlphabeticalOrder } from "./reasoning-alphabetical-order.ts";
import { applyCitationOrder, structuralHalogenCounts } from "./citation-order-pedagogy.ts";
import { resolveAcyloxyRegions } from "./reasoning-acyloxy-regions.ts";
import type { ReasoningNameFragment, UnsaturationNameContribution } from "./reasoning-name-fragments.ts";
import { reasoningFragmentId } from "./reasoning-visual-targets.ts";
import type { ReasoningVisualTarget } from "./reasoning-visual-targets.ts";
import { reconciledParentSelectionEvidence, type ParentSelectionEvidence, type parentSelectionPedagogy } from "./reasoning-parent-selection.ts";
import { presentValidatedSystematicName, reconcileSystematicName, validatedNameTargets, type NameComponent, type ValidatedNameDerivation } from "./validated-name-derivation.ts";
import { buildPedagogicalNameInventory, nameComponentBinding, repeatedAlkylBranchEvidence, verifyChemicalNameEvidence } from "./pedagogical-name-inventory.ts";
import { translatedInventoryFragments } from "./reasoning-name-links.ts";
import { equivalentRootedControlRegions } from "./pedagogical-control-hierarchy.ts";
import { refineAcceptancePresentation } from "./manual-acceptance-presentation.ts";
import { hydroxylPresentation, substituentAttachmentExplanation, nestedAssemblyExplanation } from "./hydroxy-pedagogy.ts";
import { heteroatomEvidence, heteroatomRoleExplanation } from "./heteroatom-pedagogy.ts";
import { consolidateSemanticControls, refineRepeatedControlExplanations, summarizePreviouslyExplainedBranches } from "./semantic-control-deduplication.ts";
import { completeNameAssemblyDecision, mappedSinglePrefixSummary, parentStemDecision, scopedNameAssemblyDecision, parentSkeletonExplanation, mappedParentSkeletonExplanation } from "./name-construction-pedagogy.ts";
import { verifiedScopedAlkanylLocant, namedAlkanylEvidence } from "./named-alkanyl-evidence.ts";
import { presentedComponentDecisions, repeatedAlkylMultiplicityDecisions, structuralDerivedMultiplicityDecisions } from "./component-pedagogy-evidence.ts";
import { getPotentialTetrahedralStereoCenterIds, getTetrahedralStereoCenters } from "./tetrahedral-stereochemistry.ts";
import { inspectDoubleBondUnit, inspectTetrahedralCipPriorities } from "./double-bond-stereochemistry.ts";
import { doubleBondDecision, doubleBondEndpointLabel, explainDoubleBond, type DoubleBondNumberingScope, type PedagogicalDoubleBond } from "./double-bond-pedagogy.ts";
import { tetrahedralDecision } from "./tetrahedral-pedagogy.ts";
import { deriveSteroidPedagogicalDecisions } from "./steroid-pedagogy-engine.ts";
import { auditPedagogicalCoverage, renderPedagogicalDecisionPlan, initialDecisionRationale, type PedagogicalCoverageDiagnostic, type PedagogicalDecision, type PedagogicalStepPlan } from "./pedagogical-decision-model.ts";
import { adaptDecalinEvidence, adaptNaphthaleneEvidence } from "./fused-ring-pedagogy-adapters.ts";
import { adaptPurineEvidence } from "./purine-pedagogy-adapter.ts";
import { nestedAromaticAttachmentDecisions, numberedAttachmentDecisions } from "./numbered-attachment-decisions.ts";
import { deriveSubstituentCompositionDecisions, deriveStructuralSubstituentCompositionDecisions, projectSubstituentCompositionDecisions } from "./substituent-composition-pedagogy.ts";

export type PriorityReasoningStep = {
  number: string;
  title: string;
  explanation: string;
  target?: ReasoningVisualTarget;
  fragments?: ReasoningNameFragment;
  fragmentTargets: Record<string, ReasoningVisualTarget>;
  controlAliases?: Record<string,string>;
  alphabeticalOrder?: AlphabeticalOrderPresentation;
  componentIds: string[];
  componentKind?: StructuralComponent["kind"];
  parentSelectionEvidence?: ParentSelectionEvidence;
  parentComparison?: NonNullable<ReturnType<typeof parentSelectionPedagogy>>;
  source: "FULL" | "structural" | "local";
  advancedExplanation?: string;
  /** Short narration over the same evidence, used by the name-centered view. */
  nameExplanation?: string;
  orientationTie?: "equivalent" | "unresolved";
  /** All applicable recorded comparisons produced graph-validated decisions. */
  numberingComparisonComplete?: boolean;
  explainsOmittedLocant?: boolean;
  nameRole?: ReasoningNameFragment["kind"];
  decisionIds?: string[];
  primaryDecisionIds?: string[];
  semanticRole?: "parent" | "numbering" | "substituent-composition" | "stereo";
  /** Facts already owned by the primary parent lesson producer. */
  parentFacts?: {chainCount?:true; root?:true; saturation?:true};
  tetrahedralDecisions?: PedagogicalDecision[];
  doubleBondUnits?: PedagogicalDoubleBond[];
  numberingDecisions?: PedagogicalDecision[];
};

export type PriorityReasoningModel = { steps: PriorityReasoningStep[]; name: string; coverage?: PedagogicalCoverageDiagnostic;
  coverageDecisions?: PedagogicalDecision[];
  initialDecision?: PedagogicalDecision; initialLimitation?: string; pedagogicalDecisions?: PedagogicalDecision[];
  orderingLimitation?: "cyclic-stage-dependencies" | "ambiguous-stage-dependencies" | "unremappable-visual-targets";
  orderingDecisions?: PedagogicalDecision[] };

export function shouldShowStructuralPriorityReasoning(input: {
  hasValidatedDerivation: boolean; reasoningUnsupported: boolean; structuralStatus: StructuralDerivation["status"];
}) {
  return !input.hasValidatedDerivation && input.reasoningUnsupported && input.structuralStatus === "PARTIAL";
}

const groupNames = {
  en: { none: "no characteristic suffix group", carboxylicAcid: "carboxylic acid", amide: "amide", ester: "ester", aldehyde: "aldehyde", ketone: "ketone", alcohol: "alcohol", amine:"amine", nitrile:"nitrile", heterocycle: "heterocyclic function" },
  es: { none: "sin grupo característico de sufijo", carboxylicAcid: "ácido carboxílico", amide: "amida", ester: "éster", aldehyde: "aldehído", ketone: "cetona", alcohol: "alcohol", amine:"amina", nitrile:"nitrilo", heterocycle: "función heterocíclica" },
} as const;

function unionTarget(number: string, targets: readonly ReasoningVisualTarget[]): ReasoningVisualTarget | undefined {
  const atomIds = [...new Set(targets.flatMap(target => [...target.atomIds]))];
  if (!atomIds.length) return;
  const bonds = new Map<string, readonly [number, number]>();
  for (const target of targets) for (const [a, b] of target.bondIds) bonds.set(`${Math.min(a, b)}:${Math.max(a, b)}`, [a, b]);
  const locants = new Map<string, readonly [number, number | string]>();
  for (const target of targets) for (const item of target.locants) locants.set(`${item[0]}:${item[1]}`, item);
  return { stepNumber: number, atomIds, bondIds: [...bonds.values()], locants: [...locants.values()] };
}

function verifiedExternalMultiplier(component: NameComponent, derivation: ValidatedNameDerivation) {
  if (component.externalMultiplier) return component.externalMultiplier;
  if (!component.equivalenceGroup) return "";
  const count = derivation.components.filter(item => item.equivalenceGroup === component.equivalenceGroup
    && (item.parentId ?? "parent") === (component.parentId ?? "parent")).length;
  const expected: Record<number,string> = {2:"di",3:"tri",4:"tetra",5:"penta",6:"hexa",7:"hepta",8:"octa",9:"nona",10:"deca"};
  const multiplier = expected[count];
  if (!multiplier) return "";
  const name = component.text.replace(/^(?:(?:N(?:,N)*|[0-9]+(?:,[0-9]+)*)-)/, "");
  return name.startsWith(multiplier) ? multiplier : "";
}

function peerNameForOrder(component: NameComponent, derivation: ValidatedNameDerivation) {
  const locant = /^(?:(?:N(?:,N)*|[0-9]+(?:,[0-9]+)*)-)/.exec(component.text)?.[0] ?? "";
  const cited = component.text.slice(locant.length);
  const multiplier = verifiedExternalMultiplier(component, derivation);
  const name = multiplier ? cited.slice(multiplier.length).replace(/^-/, "") : cited;
  // Locants and grouping marks are not initial letters; every alphabetic part
  // of the complete term stays in the key, including internal di-/tri- terms.
  const comparisonName = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z]/g, "").toLocaleLowerCase();
  return { cited, name, multiplier, comparisonName:component.citationKey ?? comparisonName };
}

function localizedCitationName(text:string,language:AppLanguage) {
  if(language==="en")return text;
  return text.replace(/tert-butyl/g,"terc-butil").replace(/trifluoromethyl/g,"trifluorometil").replace(/methoxy/g,"metoxi").replace(/diethyl/g,"dietil")
    .replace(/dimethyl/g,"dimetil").replace(/ethyl/g,"etil").replace(/methyl/g,"metil")
    .replace(/phenoxy/g,"fenoxi").replace(/phenyl/g,"fenilo").replace(/hydroxy/g,"hidroxi")
    .replace(/acetamide/g,"acetamida").replace(/amide/g,"amida").replace(/amine/g,"amina")
    .replace(/yl(?=amino|$|[)\]])/g,"il");
}

// Reuse only intervals derived from the verified source inventory and the
// exact generated Spanish presentation. Ambiguous translations stay absent.
const localizedNamesCache = new WeakMap<ValidatedNameDerivation, {name:string; names:Map<string,string>}>();
function verifiedSpanishComponentNames(graph:GeneratedMolecule, derivation:ValidatedNameDerivation, name:string|undefined) {
  if (!name || presentValidatedSystematicName(derivation,"es").name!==name) return new Map<string,string>();
  if (name===derivation.name && derivation.evidence?.language==="es")
    return new Map(derivation.components.map(component=>[component.id,component.text]));
  const cached=localizedNamesCache.get(derivation);
  if(cached?.name===name)return cached.names;
  const inventory=buildPedagogicalNameInventory(derivation,graph,derivation.name);
  const localized=reconcileSystematicName(graph,name);
  const localizedInventory=localized?buildPedagogicalNameInventory(localized,graph,name):undefined;
  const names=new Map(translatedInventoryFragments(inventory,name,localizedInventory).map(fragment=>[fragment.semanticId!,fragment.text]));
  localizedNamesCache.set(derivation,{name,names});return names;
}

/** A compact chemical label for a CIP ligand, derived only from its mapped
 * graph region. Keep ring branches descriptive when a rooted line formula
 * would hide their topology. */
function condensedCipLigand(graph: GeneratedMolecule, center: number, root: number, region: ReadonlySet<number>) {
  if (!region.has(root) || region.has(center) || region.size>12) return;
  const valence: Record<string,number> = {C:4,N:3,O:2,S:2,F:1,Cl:1,Br:1,I:1};
  const glyph = {1:"–",2:"=",3:"≡"} as const;
  const adjacency = new Map([...region].map(id=>[id,[] as {id:number;order:1|2|3}[]]));
  let attachment: 1|2|3|undefined, internalCount = 0;
  for (const [a,b,order=1] of graph.bonds) {
    const left=adjacency.get(a), right=adjacency.get(b);
    if (left && right) {
      left.push({id:b,order}); right.push({id:a,order});
      internalCount++;
    } else if (left || right) {
      if (attachment || !(a===center && b===root || b===center && a===root)) return;
      attachment=order;
    }
  }
  if (!attachment || internalCount!==region.size-1) return;
  const atomById = new Map(graph.atoms.map(atom=>[atom.id,atom]));
  const visited = new Set<number>();
  function render(id:number,parent?:number): { formula:string; depth:number; carbon:boolean }|undefined {
    if (visited.has(id)) return;
    visited.add(id);
    const atom=atomById.get(id), element=atom?.element ?? "C";
    const edges=adjacency.get(id)!;
    if (!atom || atom.charge || valence[element]===undefined) return;
    const hydrogens=valence[element]! - edges.reduce((used,edge)=>used+edge.order,id===root?attachment!:0);
    if (hydrogens<0) return;
    const branches: {formula:string; depth:number; carbon:boolean; order:1|2|3}[]=[];
    for (const edge of edges) if (edge.id!==parent) {
      const child=render(edge.id,id);
      if (!child) return;
      branches.push({...child,order:edge.order});
    }
    branches.sort((a,b)=>Number(b.carbon)-Number(a.carbon) || b.depth-a.depth || a.order-b.order
      || a.formula.localeCompare(b.formula,"en"));
    const [continuation,...sideBranches]=branches;
    const hydrogenToken=hydrogens ? "H"+(hydrogens===1?"":"₀₁₂₃₄₅₆₇₈₉"[hydrogens]) : "";
    const suffix=sideBranches.map(branch=>"("+(branch.order===1?"":glyph[branch.order])+branch.formula+")").join("")
      +(continuation?glyph[continuation.order]+continuation.formula:"");
    return {formula:element+hydrogenToken+suffix,depth:1+Math.max(0,...branches.map(branch=>branch.depth)),carbon:element==="C"};
  }
  const ligand=render(root);
  if (ligand && visited.size===region.size && ligand.formula.length<90) return glyph[attachment]+ligand.formula;
}

function describeCipLigand(graph: GeneratedMolecule, centerId: number, priority: {
  atomId:number|null; branchAtomIds:number[]; branchBondIds:[number,number][];
}, language:AppLanguage) {
  const en=language==="en";
  if(priority.atomId===null)return en?"hydrogen":"hidrógeno";
  const atomById=new Map(graph.atoms.map(atom=>[atom.id,atom]));
  const atom=atomById.get(priority.atomId), element=atom?.element??"C";
  const branch=new Set(priority.branchAtomIds);
  const root=priority.atomId;
  const rootBonds=graph.bonds.filter(([a,b])=>a===root||b===root);
  const neutralTerminalOxygen=(id:number)=>atomById.get(id)?.element==="O" && !atomById.get(id)?.charge
    && graph.bonds.filter(([a,b])=>a===id||b===id).length===1;
  const outsideCenter=rootBonds.every(([a,b])=>branch.has(a===root?b:a)||(a===root?b:a)===centerId);
  const attached=rootBonds.some(([a,b,order=1])=>order===1 && (a===root&&b===centerId || b===root&&a===centerId));
  if(element==="O" && attached && branch.size===1 && rootBonds.length===1 && neutralTerminalOxygen(root))
    return en?"hydroxyl group (–OH)":"grupo hidroxilo (–OH)";
  if(element==="C" && !atom?.charge && attached && outsideCenter && branch.size===3 && rootBonds.length===3) {
    const oxygens=rootBonds.filter(([a,b])=>neutralTerminalOxygen(a===root?b:a));
    if(oxygens.length===2 && oxygens.some(bond=>bond[2]===2) && oxygens.some(bond=>(bond[2]??1)===1))
      return en?"carboxyl group (–C(=O)OH)":"grupo carboxilo (–C(=O)OH)";
  }
  const ring=(graph.rings??[]).find(candidate=>candidate.kind==="aromatic"&&candidate.atomIds.includes(priority.atomId!)
    &&candidate.atomIds.every(id=>branch.has(id)));
  if(ring){
    const hydroxylCount=ring.atomIds.filter(id=>graph.bonds.some(([a,b,order])=>{
      const other=a===id?b:b===id?a:undefined;
      return other!==undefined&&order===1&&atomById.get(other)?.element==="O"&&!ring.atomIds.includes(other)
        &&(graph.bonds.filter(([x,y])=>x===other||y===other).length===1);
    })).length;
    return en?`aromatic ring${hydroxylCount?` bearing ${hydroxylCount} hydroxyl groups`:""}`
      :`anillo aromático${hydroxylCount?` con ${hydroxylCount} grupos hidroxilo`:""}`;
  }
  const formula=condensedCipLigand(graph,centerId,root,branch);
  if(formula)return formula;
  if(element==="C" && !atom?.charge && attached && rootBonds.length===2) {
    const oxygen=rootBonds.flatMap(([a,b,order=1])=>{
      const other=a===root?b:a;
      return order===1 && branch.has(other) && atomById.get(other)?.element==="O" ? [other] : [];
    })[0];
    if(oxygen!==undefined && graph.bonds.some(([a,b,order=1])=>{
      const other=a===oxygen?b:b===oxygen?a:undefined;
      return other!==undefined && other!==root && order===1 && branch.has(other)
        && (graph.rings??[]).some(ring=>ring.kind==="aromatic" && ring.atomIds.includes(other));
    })) return en?"–CH₂–O– branch attached to an aromatic ring":"rama –CH₂–O– unida a un anillo aromático";
  }
  if(element==="O") {
    const leadsToRing=rootBonds.some(([a,b,order=1])=> {
      const other=a===root?b:a;
      return order===1 && branch.has(other) && graph.rings?.some(ring=>ring.kind==="aromatic" && ring.atomIds.includes(other));
    });
    return leadsToRing?(en?"ether oxygen leading to an aromatic ring":"oxígeno de éter unido a un anillo aromático")
      :(en?"oxygen-linked branch":"rama unida por oxígeno");
  }
  return element==="C"?(en?"carbon branch":"rama carbonada")
    :en?element+"-containing branch":"rama con "+element;
}

function localTerm(text: string, language: AppLanguage) {
  if (language === "en") return text;
  const terms: Record<string, string> = {
    phenyl: "fenilo", hydroxy: "hidroxi", methyl: "metilo", "2-methylpropyl": "2-metilpropilo",
    "oic acid": "ácido carboxílico", amide: "amida",
  };
  return terms[text] ?? text;
}

function componentLabel(component: NameComponent, language: AppLanguage, derivation: ValidatedNameDerivation) {
  if (component.label && component.labelEs) return language === "en" ? component.label : component.labelEs;
  if (component.id === "parent") {
    if (derivation.principalGroup === "amide" && component.text === "acetamide") return language === "en" ? "acetamide" : "acetamida";
    if (derivation.principalGroup === "carboxylicAcid" && component.text === "benzoic acid") return language === "en" ? component.text : "ácido benzoico";
    const acyclicAcid = /^(meth|eth|prop|but|pent|hex|hept|oct|non|dec)anoic acid$/.exec(component.text);
    if (derivation.principalGroup === "carboxylicAcid" && acyclicAcid) {
      const es = { meth:"metanoico", eth:"etanoico", prop:"propanoico", but:"butanoico", pent:"pentanoico", hex:"hexanoico", hept:"heptanoico", oct:"octanoico", non:"nonanoico", dec:"decanoico" }[acyclicAcid[1]];
      return language === "en" ? component.text : `ácido ${es}`;
    }
    return component.text;
  }
  if (component.id === "suffix") return groupNames[language][derivation.principalGroup];
  if (component.id === "aryl-prefix" && component.text.includes(",") && language === "es")
    return `Grupos metilo en C${component.numbering.map(([, locant]) => locant).join(" y C")}`;
  if (component.id === "aryl" || component.text.endsWith("phenyl")) {
    if (language === "en") return component.text;
    return component.text.replace(/2-methylpropyl/g, "2-metilpropil")
      .replace(/hydroxy/g, "hidroxi")
      .replace(/methyl/g, "metil")
      .replace(/phenyl/g, "fenilo");
  }
  if (component.id.startsWith("sugar-") && (component.labelEs || component.label))
    return language === "es" ? component.labelEs ?? component.label! : component.label ?? component.labelEs!;
  // Translate the complete rooted substituent first: dropping its leading
  // locant turns e.g. 2-methylpropyl into the unrecognized "methylpropyl".
  const term = component.text.replace(/^\(|\)$/g, "");
  const translated = language === "es" && component.id === "acyloxy" && component.labelEs
    ? component.labelEs : localTerm(term, language);
  const locant = component.locant === undefined ? "" : language === "en" ? ` at ${component.locant}` : ` en ${component.locant}`;
  return `${translated}${locant}`;
}

function localizedComponentExplanation(component: NameComponent, language: AppLanguage) {
  if (language === "en") return component.explanation;
  // Name components may come from an English source while the reasoning UI is
  // Spanish. Use an authored Spanish explanation when available; never leak an
  // English sentence into the localized view.
  const explanation = component.explanationEs ?? (component.language === "es" ? component.explanation : undefined);
  if (!explanation) return undefined;
  return explanation
    .replace(/\bhydroxy\b/gi, "hidroxi")
    .replace(/\bphenyl\b/gi, "fenilo")
    .replace(/\b2-methylpropyl\b/gi, "2-metilpropilo")
    .replace(/\bmethyl\b/gi, "metilo")
    .replace(/\bethyl\b/gi, "etilo")
    .replace(/\bacetyl\b/gi, "acetilo");
}

function componentFragment(component: NameComponent, language: AppLanguage, derivation: ValidatedNameDerivation, graph:GeneratedMolecule): ReasoningNameFragment {
  const literal=!!derivation.evidence || component.language===language;
  const fusedControl=derivation.evidence?.construction==="fused-tricyclic-arene";
  const decalinControl=derivation.evidence?.construction==="fused-decalin";
  const fusedStereoControl=derivation.evidence?.construction==="fused-tricyclic-stereo";
  const ringControl=fusedControl?/^fused-ring:(\d+)$/.exec(component.id):decalinControl||fusedStereoControl?/^fused-ring-(\d+)$/.exec(component.id):null;
  const junctionControl=fusedStereoControl?/^fusion-junction-(\d+)$/.exec(component.id):null;
  const text = ringControl
    ?language==="en"?`ring ${ringControl[1]}`:`anillo ${ringControl[1]}`
    :fusedControl&&component.id==="fusion-bonds"?language==="en"?"fusion bonds":"enlaces de fusión"
    :fusedControl&&component.id==="fusion-atoms"?language==="en"?"fusion atoms":"átomos de fusión"
    :decalinControl&&component.id==="fusion-junction"?language==="en"?"fusion junction":"unión de fusión"
    :junctionControl?language==="en"?`fusion ${junctionControl[1]}`:`fusión ${junctionControl[1]}`
    :fusedStereoControl&&component.id==="stereo-descriptor"?language==="en"?"global fusion stereodescriptors":"estereodescriptores globales de fusión"
    :language === "es" && ["steroid-side-chain","steroid-stereo"].includes(component.id) && component.labelEs ? component.labelEs
    :literal ? component.text || (language === "en" ? component.label : component.labelEs) || component.id
      : componentLabel(component, language, derivation);
  const parentAtoms=new Set(derivation.parentAtomIds);
  const positions=component.numbering.flatMap(([id,locant])=>parentAtoms.has(id)&&typeof locant==="number"?[locant]:[]);
  const attachments=component.bondIds.filter(([a,b])=>parentAtoms.has(a)!==parentAtoms.has(b)).length;
  const repeated=component.role==="prefix" && positions.length>1 && attachments===positions.length;
  const parent=derivation.components.find(item=>item.id==="parent");
  const attachment=parent?substituentAttachmentExplanation(component,parent,derivation.components,graph,language):undefined;
  const explanation=attachment??(repeated
    ? language==="en" ? `The selected prefix represents ${positions.length} separate groups at parent positions ${positions.join(", ")}.`
      : `El prefijo seleccionado representa ${positions.length} grupos separados en las posiciones ${positions.join(", ")} de la estructura principal.`
    : localizedComponentExplanation(component, language));
  const atom=component.atomIds.length===1?graph.atoms.find(item=>item.id===component.atomIds[0]):undefined;
  const chemicalLabel=component.role==="prefix" && atom?.element==="C" && /^(?:meth|met)$/i.test(text)
    ? language==="en"?"Select the methyl carbon":"Seleccionar el carbono del metilo"
    :component.role==="prefix" && atom?.element==="O" && /^(?:oxy|oxi)$/i.test(text)
      ? language==="en"?"Select the linking oxygen":"Seleccionar el oxígeno de unión" : undefined;
  const label=chemicalLabel ?? (language==="en"?component.label:component.labelEs);
  return { text, label: label ?? (language === "en" ? `Select ${text}` : `Seleccionar ${text}`),
    kind: component.role === "parent" ? "parent" : component.role === "suffix" ? "function"
      : component.role === "unsaturation" ? "unsaturation"
      : component.role === "substituent" || component.role === "prefix" ? "substituent" : "numbering",
    ...(literal?{start:component.start,language:component.language,numberingScope:component.numberingScope}:{}),
    ...(explanation?{explanation}:{}),
    semanticId: component.id, atomIds: component.atomIds, bondIds: component.bondIds };
}

function safeValidatedTargets(graph:GeneratedMolecule,derivation:ValidatedNameDerivation) {
  const targets=validatedNameTargets(derivation), evidence=derivation.evidence;
  if(derivation.principalGroup==="amide" && targets.parent && targets.suffix) {
    const parent=unionTarget("parent",[targets.parent,targets.suffix]);
    if(parent)targets.parent={...parent,stepNumber:"parent"};
  }
  if(!evidence || evidence.numbering.comparison!==0
    || !["retained-aromatic","aromatic-ester","functional-monocycle","polysubstituted-benzene-prefixes"].includes(evidence.construction))return targets;
  const parent=new Set(derivation.components.find(c=>c.role==="parent")?.atomIds??[]);
  const visible=buildValidatedVisualNumbering(graph,derivation);
  return Object.fromEntries(Object.entries(targets).map(([id,target])=>[id,{...target,
    locants:target.locants.filter(([atom,locant])=>!parent.has(atom)||typeof locant!=="number"||visible.get(atom)===locant)}]));
}

function makeStep(input: {
  number: string; title: string; explanation: string; components: readonly NameComponent[];
  derivation: ValidatedNameDerivation; language: AppLanguage; graph: GeneratedMolecule;
  semanticRole?: PriorityReasoningStep["semanticRole"];
  parentFacts?: PriorityReasoningStep["parentFacts"];
  alphabeticalOrder?: AlphabeticalOrderPresentation;
}): PriorityReasoningStep {
  const { number, title, explanation, derivation, language, graph, alphabeticalOrder, semanticRole } = input;
  const components = input.components.filter((component, index, all) => all.findIndex(item => item.id === component.id) === index);
  const targets = safeValidatedTargets(graph,derivation);
  const fragments = components.map(component => componentFragment(component, language, derivation, graph));
  // Preserve the individual controls but promote a collective prefix only
  // when its verified occurrences are independent and exhaust that region.
  for (const prefix of components.filter(component=>component.role==="prefix")) {
    const occurrences=components.filter(component=>component.role==="substituent" && component.parentId===prefix.id);
    const parentAtoms=new Set(derivation.parentAtomIds), aggregate=new Set(occurrences.flatMap(item=>item.atomIds));
    const independent=occurrences.length>1 && occurrences.every(item=>item.text===occurrences[0].text
      && typeof item.locant==="number" && item.numbering.some(([id,n])=>parentAtoms.has(id)&&n===item.locant)
      && item.bondIds.filter(([a,b])=>parentAtoms.has(a)!==parentAtoms.has(b)).length===1)
      && new Set(occurrences.map(item=>item.locant)).size===occurrences.length
      && occurrences.every((item,i)=>occurrences.every((other,j)=>i===j||item.atomIds.every(id=>!other.atomIds.includes(id))))
      && equivalentRootedControlRegions(graph,occurrences.map(item=>item.atomIds),derivation.parentAtomIds)
      && aggregate.size===prefix.atomIds.length && prefix.atomIds.every(id=>aggregate.has(id));
    if(!independent)continue;
    const scopeLabel=language==="en"?"Equivalent groups":"Grupos equivalentes";
    for(const item of [prefix,...occurrences]){
      const index=components.indexOf(item), fragment=fragments[index];if(!fragment)continue;
      const collective=item===prefix;
      fragment.controlPresentation={category:collective?"multiplicity":"equivalent-occurrence",
        level:collective?"primary":"secondary",scopeId:prefix.id,scopeLabel,
        positionLabel:collective?`${fragment.text} · ${occurrences.length} ${language==="en"?"groups":"grupos"}`
          :`${fragment.text} · C${item.locant}`};
    }
  }
  // A step already gives the explanation for its selected target. Repeating
  // the same sentence beneath that control adds no information.
  fragments.forEach(fragment=>{if(fragment.explanation===explanation)delete fragment.explanation;});
  if(title===(language==="en"?"Principal functional group":"Grupo funcional principal"))
    fragments.forEach((fragment,index)=>{if(components[index].role==="suffix")delete fragment.explanation;});
  if(title===(language==="en"?"Parent structure":"Estructura principal")
    &&components.some(component=>component.id==="parent")
    &&(explanation.startsWith("The aromatic ring is the parent because")
      ||explanation.startsWith("El anillo aromático es la estructura principal porque")))
    fragments.forEach((fragment,index)=>{if(components[index].id==="parent")delete fragment.explanation;});
  if ([language === "en" ? "Substituents and locants" : "Sustituyentes y localizadores",
    language === "en" ? "Further substituent details" : "Detalle de los sustituyentes"].includes(title))
    fragments.forEach((fragment, index) => {
      const component = components[index], parentAtoms = new Set(derivation.parentAtomIds);
      const positions = component.numbering.filter(([id, locant]) => parentAtoms.has(id) && typeof locant === "number");
      const attachments = component.bondIds.filter(([a, b]) => parentAtoms.has(a) !== parentAtoms.has(b)).length;
      const repeatedPrefix = component.role === "prefix" && positions.length > 1 && attachments === positions.length;
      if (!component.equivalenceGroup && !repeatedPrefix) delete fragment.explanation;
    });
  if (title === (language === "en" ? "Alphabetical order" : "Orden alfabético"))
    fragments.forEach(fragment => delete fragment.explanation);
  const combined: ReasoningNameFragment | undefined = fragments.length
    ? { ...fragments[0], additionalFragments: fragments.slice(1) } : undefined;
  const fragmentTargets: Record<string, ReasoningVisualTarget> = {};
  components.forEach((component, index) => {
    const presentationOnly = !derivation.components.some(existing => existing.id === component.id);
    const target = targets[component.id] ?? (component.equivalenceGroup || presentationOnly
      ? {stepNumber:component.id,atomIds:component.atomIds,bondIds:component.bondIds,locants:component.numbering} : undefined), fragment = fragments[index];
    if (target) fragmentTargets[reasoningFragmentId(number, fragment)] = { ...target, stepNumber: number,
      fragmentId: reasoningFragmentId(number, fragment) };
  });
  const locantFragments: ReasoningNameFragment[] = [], numberingTargets: ReasoningVisualTarget[] = [], seenLocants = new Set<string>();
  const addLocants = (component: NameComponent, labelPrefix: string) => {
    const entries = derivation.evidence
      ? (["fused-naphthalene","fused-tricyclic-arene"].includes(derivation.evidence.construction)&&component.id==="parent"
        ? component.numbering.map(([atomId,locant])=>({atomId,locant,start:component.writtenLocants?.find(item=>item.atomId===atomId)?.start}))
        : (component.writtenLocants??[]).map(item=>({atomId:item.atomId,locant:item.locant,start:item.start})))
      : component.numbering.map(([atomId,locant])=>({atomId,locant,start:undefined}));
    for (const {atomId,locant,start} of entries) {
      if (!graph.atoms.some(atom => atom.id === atomId)) continue;
      if (component.id === "parent" && derivation.evidence?.numbering.comparison === 0
        && ["retained-aromatic", "aromatic-ester", "functional-monocycle", "polysubstituted-benzene-prefixes"].includes(derivation.evidence.construction)
        && buildValidatedVisualNumbering(graph,derivation).get(atomId) !== locant) continue;
      const key = `${atomId}:${locant}`;
      if (seenLocants.has(key)) continue;
      seenLocants.add(key);
      const label = `${labelPrefix} ${locant}`;
      const retained = component.id === "parent" && (derivation.parentSystem === "purine"
        || derivation.evidence?.construction === "fused-naphthalene");
      const neighbors = retained ? component.numbering.filter(([other])=>graph.bonds.some(([a,b])=>
        a===atomId && b===other || b===atomId && a===other)).map(([other,n])=>{
          const element=graph.atoms.find(atom=>atom.id===other)?.element ?? "C";
          return `${element}${n}`;
        }) : [];
      const element = graph.atoms.find(atom=>atom.id===atomId)?.element ?? "C";
      const description = neighbors.length ? (language === "en"
        ? `${element}${locant} is bonded within the retained parent to ${neighbors.join(", ")}.`
        : `${element}${locant} está unido dentro del padre retenido a ${neighbors.join(", ")}.`) : undefined;
      const item: ReasoningNameFragment = { text: String(locant), label, kind: "numbering",
        numberingScope:component.id,
        ...(start!==undefined?{start,language,numberingScope:component.id}:{}),
        semanticId: `locant:${component.id}:${atomId}:${locant}`, atomIds: [atomId], ...(description ? {explanation:description} : {}) };
      locantFragments.push(item);
      const fragmentId = reasoningFragmentId(number, item);
      const target = { stepNumber: number, fragmentId, atomIds: [atomId], bondIds: [], locants: [[atomId, locant]] as [number, number | string][] };
      fragmentTargets[fragmentId] = target; numberingTargets.push(target);
    }
  };
  if (title === (language === "en" ? "Numbering" : "Numeración")) {
    const parent = components.find(component => component.id === "parent");
    const aryl = components.find(component => component.id === "aryl");
    if (parent) addLocants(parent, language === "en" ? "Parent locant" : "Localizador de la estructura principal");
    if (aryl) addLocants(aryl, language === "en" ? "Phenyl ring locant" : "Localizador del anillo fenilo");
  }
  for (const component of components) if (component.parentId && component.writtenLocants?.length)
    addLocants(component, language==="en" ? "Internal locant" : "Localizador interno");
  // Only introduce progressive disclosure when the reconciled source provides
  // at least one exact written locant for the same molecular scope. Unknown
  // positions stay visible; a displayed translation is not used as proof.
  for (const component of components) {
    const scoped=locantFragments.filter(item=>item.numberingScope===component.id);
    const written=scoped.filter(item=>item.start!==undefined
      && derivation.name.slice(item.start,item.start+item.text.length)===item.text);
    if (!written.length || scoped.length<2) continue;
    const atoms=new Set(component.atomIds);
    const aromatic=(graph.rings??[]).some(ring=>ring.kind==="aromatic" && ring.atomIds.every(id=>atoms.has(id)));
    const scopeLabel=component.id==="parent" ? language==="en"?"Parent structure":"Estructura principal"
      : aromatic ? language==="en"?"Aromatic ring":"Anillo aromático"
        : language==="en"?"Substituent":"Sustituyente";
    for (const item of scoped) {
      const atom=graph.atoms.find(candidate=>candidate.id===item.atomIds?.[0]);
      if (!atom) continue;
      const isWritten=written.includes(item);
      item.controlPresentation={scopeId:component.id,scopeLabel,
        positionLabel:item.text===atom.element ? item.text : `${atom.element??"C"}${item.text}`,
        category:isWritten?"written-locant":"structural-numbering",
        level:isWritten?"primary":"complementary"};
    }
  }
  // Literal internal locants select branch atoms only. Never merge these into
  // parent numbering or the canvas's global map.
  if(title===(language==="en"?"Numbering":"Numeración")) for (const component of components)
    if (component.locant === "N") {
    const atomId=component.numbering.find(([,locant])=>locant==="N")?.[0];
    const defaultStart=component.start>=2&&derivation.name.slice(component.start-2,component.start)==="N-"
      ?component.start-2:derivation.name.slice(component.start,component.start+2)==="N-"?component.start:component.start-2;
    const starts=component.nLocantStarts??[defaultStart];
    for(const [index,start] of starts.entries()) if(atomId!==undefined && derivation.name.slice(start,start+1)==="N") {
      const item: ReasoningNameFragment={text:"N",start,kind:"numbering",language,numberingScope:component.id,
        atomIds:[atomId],semanticId:`amide-n-locant:${component.id}${starts.length>1?`:${index}`:""}`,
        label:derivation.principalGroup==="amide"
          ?language==="en"?"Amide nitrogen locant":"Localizador del nitrógeno amídico"
          :language==="en"?"Amine nitrogen locant":"Localizador del nitrógeno de la amina"};
      locantFragments.push(item);
      const fragmentId=reasoningFragmentId(number,item);
      fragmentTargets[fragmentId]={stepNumber:number,fragmentId,atomIds:[atomId],bondIds:[],locants:[]};
    }
  }
  if(title===(language==="en"?"Substituents and locants":"Sustituyentes y localizadores"))
    for(const component of components) if(component.attachmentScope==="amide-nitrogen"&&component.equivalenceGroup&&component.text.startsWith("di")) {
      const item:ReasoningNameFragment={text:"di",start:component.start,kind:"substituent",language,
        semanticId:`amide-multiplier:${component.id}`,atomIds:component.atomIds,bondIds:component.bondIds,
        label:language==="en"?"Two equivalent substituents":"Dos sustituyentes equivalentes"};
      locantFragments.push(item);const fragmentId=reasoningFragmentId(number,item);
      fragmentTargets[fragmentId]={stepNumber:number,fragmentId,atomIds:component.atomIds,bondIds:component.bondIds,locants:[]};
    }
  for(const component of components) if(component.internalNumbering
    && !(title===(language==="en"?"Numbering":"Numeración")&&component.locant==="N")) {
    const systematic = /^prop-([1-9])-en-([1-9])-(?:il|yl)$/.exec(component.text);
    if (systematic) {
      for (const [token, relative] of [[systematic[1],5],[systematic[2],10]] as const) {
        const locant=Number(token), atomId=component.internalNumbering.find(([,n])=>n===locant)?.[0];
        if(atomId===undefined)continue;
        const item: ReasoningNameFragment={text:token,start:component.start+relative,kind:"numbering",language,
          numberingScope:component.id,locant,atomIds:[atomId],semanticId:`branch-locant:${component.id}:${relative}`,
          label:language==="en"?`Branch locant ${locant}`:`Localizador interno de rama ${locant}`};
        locantFragments.push(item);
        const fragmentId=reasoningFragmentId(number,item);
        fragmentTargets[fragmentId]={stepNumber:number,fragmentId,atomIds:[atomId],bondIds:[],locants:[[atomId,locant]]};
      }
      continue;
    }
    const written=/^([1-9](?:,[1-9])*)-/.exec(component.text);
    if(!written)continue;
    let relative=0;
    for(const token of written[1].split(",")) {
      const locant=Number(token), atomId=component.internalNumbering.find(([,n])=>n===locant)?.[0];
      if(atomId===undefined)continue;
      const item: ReasoningNameFragment={text:token,start:component.start+relative,kind:"numbering",language,
        numberingScope:component.id,locant,atomIds:[atomId],semanticId:`branch-locant:${component.id}:${relative}`,
        label:language==="en"?`Branch locant ${locant}`:`Localizador interno de rama ${locant}`};
      relative+=token.length+1;
      locantFragments.push(item);
      const fragmentId=reasoningFragmentId(number,item);
      fragmentTargets[fragmentId]={stepNumber:number,fragmentId,atomIds:[atomId],bondIds:[],locants:[[atomId,locant]]};
    }
  }
  // The parent and standalone ring controls already appeared in their own
  // explanation stages. Keep composite branch controls here: an N-benzyl
  // branch, for example, is more than its phenyl ring and remains selectable.
  const numberingStage = title === (language === "en" ? "Numbering" : "Numeración");
  const displayedFragments = numberingStage ? fragments.filter((_, index) => {
    const component = components[index]!;
    if (component.id === "parent") return false;
    const atoms = new Set(component.atomIds);
    const standaloneRing = (graph.rings ?? []).some(ring => ring.atomIds.length === atoms.size
      && ring.atomIds.every(atomId => atoms.has(atomId)));
    return !standaloneRing;
  }) : fragments;
  const allFragments = [...displayedFragments, ...locantFragments];
  const fragmentView = allFragments.length ? { ...allFragments[0], additionalFragments: allFragments.slice(1) } : undefined;
  const stepTargets = title === (language === "en" ? "Numbering" : "Numeración")
    ? numberingTargets : components.map(component => targets[component.id] ?? (component.equivalenceGroup || !derivation.components.some(existing => existing.id === component.id)
      ? {stepNumber:component.id,atomIds:component.atomIds,bondIds:component.bondIds,locants:component.numbering}:undefined)).filter(Boolean);
  return { number, title, explanation, target: unionTarget(number, stepTargets),
    fragments: alphabeticalOrder ? undefined : fragmentView,
    fragmentTargets: alphabeticalOrder ? {} : fragmentTargets,
    componentIds: components.map(component => component.id), source: "FULL", alphabeticalOrder, semanticRole,
    parentFacts:input.parentFacts };
}

function renderCommonPedagogy(input: { decisions: readonly PedagogicalDecision[]; plan: readonly PedagogicalStepPlan[];
  derivation: ValidatedNameDerivation; graph: GeneratedMolecule; language: AppLanguage; extras?: readonly NameComponent[] }) {
  const rendered = renderPedagogicalDecisionPlan(input.decisions, input.plan, input.language);
  const components = new Map([...input.derivation.components, ...(input.extras ?? [])].map(component => [component.id, component]));
  const steroid = input.derivation.evidence?.steroidPedagogy;
  if (steroid) for (const [id, component] of components) {
    if (!/^(?:steroid|testosterone)-locant-\d+$/.test(id) || component.atomIds.length !== 1) continue;
    const atomId = component.atomIds[0], locant = component.numbering.find(([atom]) => atom === atomId)?.[1];
    if (typeof locant !== "number" || steroid.locants[String(locant)] !== atomId) continue;
    const rings = steroid.rings.filter(ring => ring.atomIds.includes(atomId) && ring.bondIds.every(([a,b]) =>
      input.graph.bonds.some(([x,y]) => a === x && b === y || a === y && b === x)));
    const neighbors = Object.entries(steroid.locants).filter(([,other]) => input.graph.bonds.some(([a,b]) =>
      a === atomId && b === other || b === atomId && a === other)).map(([n]) => `C${n}`);
    const functions = steroid.functions.filter(item => item.locant === locant && item.atomIds.includes(atomId));
    const labels = rings.map(r => r.id.replace(/^.*?([ABCD])$/i,"$1"));
    const ringEn = labels.length ? `Ring${labels.length > 1 ? "s" : ""} ${labels.join(" and ")}${labels.length > 1 ? " meet here" : " contains this atom"}. ` : "";
    const ringEs = labels.length ? `${labels.length > 1 ? "Aquí se unen los anillos" : "Este átomo pertenece al anillo"} ${labels.join(" y ")}. ` : "";
    const neighborEn = neighbors.length ? `Its numbered neighbors are ${neighbors.join(", ")}. ` : "";
    const neighborEs = neighbors.length ? `Sus vecinos numerados son ${neighbors.join(", ")}. ` : "";
    const functionEn = functions.map(f=>f.kind === "ketone" ? "It bears a ketone carbonyl." : "It bears a hydroxyl group.").join(" ");
    const functionEs = functions.map(f=>f.kind === "ketone" ? "Lleva un carbonilo de cetona." : "Lleva un grupo hidroxilo.").join(" ");
    if (ringEn || neighborEn || functionEn) components.set(id,{...component,
      explanation: `${ringEn}${neighborEn}${functionEn}`.trim(), explanationEs: `${ringEs}${neighborEs}${functionEs}`.trim()});
  }
  return rendered.map((item, index) => {
    const targets = item.componentIds.map(id => components.get(id)).filter((value): value is NameComponent => Boolean(value));
    const step = makeStep({ number: String(index + 1), title: item.title, explanation: item.explanation, components: targets,
      derivation: input.derivation, language: input.language, graph: input.graph, semanticRole:item.semanticRole });
    step.decisionIds = item.decisionIds;
    step.primaryDecisionIds = item.primaryDecisionIds;
    if (item.advancedExplanation) step.advancedExplanation = item.advancedExplanation;
    return step;
  });
}

function renderCommonPedagogyModel(input: { decisions: readonly PedagogicalDecision[]; plan: readonly PedagogicalStepPlan[];
  derivation: ValidatedNameDerivation; graph: GeneratedMolecule; language: AppLanguage; activeName?: string;
  profile?: "blue-book-2013" | "iupac-1979-legacy"; extras?: readonly NameComponent[] }): PriorityReasoningModel {
  const name = input.activeName ?? input.derivation.name;
  const inventory = buildPedagogicalNameInventory(name === input.derivation.name ? input.derivation
    : reconcileSystematicName(input.graph,name) ?? input.derivation, input.graph, name);
  const decisions = input.decisions.map(decision=>({...decision})), plan = input.plan.map(step=>({...step,detailDecisionIds:[...step.detailDecisionIds??[]]}));
  const mappedParent=input.derivation.components.find(c=>c.id==="parent");
  const parentDecision = mappedParent && decisions.find(d=>
    (d.kind==="parent-selection" || d.kind==="parent-recognition" || d.kind==="ring-system-recognition")
    && d.atomIds.length===mappedParent.atomIds.length && d.atomIds.every(id=>mappedParent.atomIds.includes(id))
    && plan.some(step=>step.decisionIds.includes(d.id)));
  if(parentDecision) {
    const skeleton=mappedParentSkeletonExplanation(input.graph,mappedParent!,input.derivation.status);
    if(skeleton) parentDecision.explanation={
      en:parentDecision.explanation.en+" "+skeleton.en,
      es:parentDecision.explanation.es+" "+skeleton.es,
    };
  }
  const stemParent=decisions.find(d=>d.kind==="parent-recognition" || d.kind==="ring-system-recognition");
  const stem = stemParent && parentStemDecision(inventory,stemParent.id);
  const parentStep = plan.find(s=>s.decisionIds.includes(stemParent?.id ?? ""));
  if (stem && parentStep && !decisions.some(d=>d.id===stem.id)) {
    decisions.push(stem);
    parentStep.detailDecisionIds.push(stem.id);
  }
  const fixedParent = input.derivation.components.find(component=>component.id === "parent");
  for (const item of input.decisions.filter(decision=>decision.kind === "conventional-numbering")) {
    const steroidMap = input.derivation.evidence?.steroidPedagogy?.locants;
    const numberingMap = steroidMap ? Object.entries(steroidMap).map(([n,id])=>[id,Number(n)] as const) : fixedParent?.numbering;
    const fixed = numberingMap && fixedNumberingDecision({source:item,graph:input.graph,profile:input.profile,numberingMap});
    const owner = plan.find(step=>step.decisionIds.includes(item.id));
    if (fixed && owner) {
      fixed.explanation = fixed.why!;
      decisions.push(fixed);
      owner.detailDecisionIds.push(fixed.id);
    }
  }
  const selection = selectValidatedInitialDecision(input);
  const initialDecision = selection.special && selection.decision && !decisions.some(d=>d.kind==="retained-identity")
    && plan[0]?.decisionIds.some(id=>decisions.some(d=>d.id===id && (d.kind==="parent-selection" || d.kind==="parent-recognition")))
    ? selection.decision : undefined;
  if (initialDecision) {
    decisions.push(initialDecision);
    plan[0].detailDecisionIds.push(initialDecision.id);
  }
  const steps = renderCommonPedagogy({...input,decisions,plan});
  // Conventional fused-system positions are structural references unless
  // written in the name. Keep individual targets in the secondary hierarchy.
  const parent=input.derivation.components.find(c=>c.id==="parent");
  const numberingStep=steps.find(s=>s.semanticRole==="numbering"&&s.componentIds.includes("parent"));
  if(parent&&numberingStep&&parent.numbering.length>6&&(input.graph.rings?.filter(r=>
    r.atomIds.every(id=>parent.atomIds.includes(id))).length??0)>=2){
    const en=input.language==="en", atoms=new Map(input.graph.atoms.map(a=>[a.id,a]));
    const parts=numberingStep.fragments?[numberingStep.fragments,...numberingStep.fragments.additionalFragments??[]]:[];
    for(const part of parts){
      if(part.numberingScope!==parent.id||part.start!==undefined||!part.atomIds?.length)continue;
      const id=part.atomIds[0]!, n=parent.numbering.find(([a])=>a===id)?.[1];
      if(n===undefined)continue;
      part.structuralReference="local-structural-role";
      part.controlPresentation={category:"structural-numbering",level:"secondary",scopeId:"fused-positions",
        scopeLabel:en?"All ring positions":"Todas las posiciones del anillo",positionLabel:(atoms.get(id)?.element??"C")+n};
      delete part.explanation;
    }
    const fusion= input.graph.rings!.filter(r=>r.atomIds.every(id=>parent.atomIds.includes(id)))
      .flatMap(r=>r.atomIds).filter((id,i,all)=>all.indexOf(id)!==i);
    const nitrogen=parent.numbering.filter(([id])=>atoms.get(id)?.element==="N").map(([id])=>id);
    for(const [key,ids,label] of [["hetero",nitrogen,en?"Ring nitrogens":"Nitrógenos del anillo"],
      ["fusion",[...new Set(fusion)],en?"Fusion atoms":"Átomos de fusión"]] as const){
      if(!ids.length)continue;
      if(parts.some(p=>p.atomIds?.length===ids.length&&ids.every(id=>p.atomIds!.includes(id))))continue;
      const part:ReasoningNameFragment={text:label,label,kind:"numbering",semanticId:"fused-group:"+key,
        structuralReference:"local-structural-role",atomIds:ids,bondIds:[],
        controlPresentation:{category:"written-locant",level:"primary",scopeId:"fused-system",scopeLabel:label,
          positionLabel:parent.numbering.filter(([id])=>ids.includes(id)).map(([id,n])=>(atoms.get(id)?.element??"C")+n).join(", ")}};
      const id=reasoningFragmentId(numberingStep.number,part);
      numberingStep.fragmentTargets[id]={stepNumber:numberingStep.number,fragmentId:id,atomIds:ids,bondIds:[],
        locants:parent.numbering.filter(([id])=>ids.includes(id))};
      numberingStep.fragments=numberingStep.fragments?{...numberingStep.fragments,
        additionalFragments:[...numberingStep.fragments.additionalFragments??[],part]}:part;
    }
  }
  const names=input.language==="es"?new Map([...input.derivation.components.map(c=>[c.id,localizedCitationName(c.text,"es")] as const),
        ...verifiedSpanishComponentNames(input.graph,input.derivation,name)]):new Map<string,string>();
  refineAcceptancePresentation({steps,derivation:input.derivation,graph:input.graph,language:input.language,names});
  const coverage = auditPedagogicalCoverage({ name, chemicalStatus: "FULL", decisions, plan,
    profile: input.decisions.some(d => d.kind === "retained-identity") ? "common-steroid-name"
      : input.derivation.evidence?.steroidPedagogy ? "conventional-steroid" : input.derivation.parentSystem ?? input.derivation.evidence?.construction,
    nameSource: "reconciled-active-name", inventory,
    steps: steps.map(step => ({ title: step.title, explanation: step.explanation, componentIds: step.componentIds,
      decisionIds: step.decisionIds ?? [], primaryDecisionIds:step.primaryDecisionIds })), componentIds: input.derivation.components.map(component => component.id) });
  return { name, steps, coverage, ...(initialDecision ? {initialDecision} : {}) };
}

/** Projects FULL component evidence into the same numbered priority-list UI as
 * the original reasoning flow. Its ordering is semantic, never component order. */
type ValidatedReasoningInput = {
  derivation: ValidatedNameDerivation; graph: GeneratedMolecule; language: AppLanguage;
  alphabeticalOrder?: AlphabeticalOrderPresentation;
  activeName?: string;
  displayDerivation?: ValidatedNameDerivation;
  structuralEvidence?: StructuralDerivation;
  profile?: "blue-book-2013" | "iupac-1979-legacy";
};

/** Select from chemical evidence before constructing presentation steps. */
export function selectValidatedInitialDecision(input: ValidatedReasoningInput):
  {decision?: PedagogicalDecision; selected?: NameComponent; special?: boolean; initialLimitation?: string} {
  if (input.profile !== "blue-book-2013") return {initialLimitation: input.profile === "iupac-1979-legacy"
    ? "1979-initial-rule-evidence-unavailable" : "active-profile-unavailable"};
  const {derivation, graph} = input;
  const parent = derivation.components.find(c => c.id === "parent") ?? derivation.components.find(c => c.role === "parent");
  const suffix = derivation.components.find(c => c.role === "suffix");
  const element = (id:number) => graph.atoms.find(a => a.id === id)?.element ?? "C";
  const nitro = derivation.components.filter(c => c.role === "prefix" && /nitro$/i.test(c.text)
    && c.atomIds.some(n => element(n) === "N" && c.atomIds.filter(o => element(o) === "O"
      && graph.bonds.some(([a,b]) => a === n && b === o || a === o && b === n)).length === 2));
  const halogen = derivation.components.filter(c => c.role === "prefix" && /(?:fluoro|chloro|bromo|iodo)$/i.test(c.text)
    && c.atomIds.some(id => ["F","Cl","Br","I"].includes(element(id))
      && graph.bonds.some(([a,b]) => a === id && derivation.parentAtomIds.includes(b) || b === id && derivation.parentAtomIds.includes(a))))
    .sort((a,b) => a.text.localeCompare(b.text, "en"));
  const special = Boolean(derivation.evidence?.steroidPedagogy) || derivation.parentSystem === "purine";
  const alkoxy=derivation.principalGroup==="none"&&!special?derivation.components.find(component=>component.parentId==="parent"
    &&(component.role==="prefix"||component.role==="substituent")&&component.atomIds.some(oxygen=>{
      if(element(oxygen)!=="O")return false;
      const bonds=graph.bonds.filter(([a,b])=>a===oxygen||b===oxygen);
      if(bonds.length!==2||bonds.some(([, ,order])=>(order??1)!==1))return false;
      const ends=bonds.map(([a,b])=>a===oxygen?b:a);
      return ends.every(id=>element(id)==="C")&&ends.filter(id=>derivation.parentAtomIds.includes(id)).length===1
        &&!(graph.rings??[]).some(ring=>ring.atomIds.includes(ends.find(id=>!derivation.parentAtomIds.includes(id))!))
        &&ends.some(id=>component.atomIds.includes(id))&&bonds.every(([a,b])=>component.bondIds.some(([x,y])=>a===x&&b===y||a===y&&b===x));
    })):undefined;
  if (!special && derivation.principalGroup === "heterocycle")
    return {initialLimitation:"heterocycle-nomenclature-evidence-unavailable"};
  const selected = special ? parent : derivation.principalGroup !== "none" && derivation.principalGroup !== "heterocycle"
    ? suffix : nitro[0] ?? halogen[0] ?? alkoxy ?? parent;
  if (!selected || !selected.atomIds.length || selected.atomIds.some(id => !graph.atoms.some(a => a.id === id))
    || selected.bondIds.some(([a,b]) => !graph.bonds.some(([x,y]) => a === x && b === y || a === y && b === x)))
    return {initialLimitation:"initial-structural-evidence-unavailable"};
  const isNitro = !special && selected === nitro[0];
  const isHalogen = !special && selected === halogen[0];
  const isAlkoxy = !special && selected === alkoxy;
  const isFunction = !special && selected === suffix;
  const spanishSuffix=isFunction ? verifiedSpanishComponentNames(graph,derivation,input.activeName ?? presentValidatedSystematicName(derivation,"es").name).get(selected.id) : undefined;
  const rule = special && derivation.evidence?.steroidPedagogy ? "P-59.1.3; P-101.2"
    : isFunction ? "P-15; P-59.1.1–P-59.1.2; P-41; P-43"
    : isAlkoxy ? "P-59.1.9; Table 5.1; P-63.2.2" : isNitro || isHalogen ? "P-59.1.9; Table 5.1" : "P-59.1.3; P-44";
  const explanation = special ? {
    en:"The specific parent identifies the structure used for this name.",
    es:"El padre específico identifica la estructura utilizada para este nombre.",
  } : isFunction ? {
    en:`The mapped ${groupNames.en[derivation.principalGroup]} group is the principal function and is expressed by the suffix “${selected.text}”.`,
    es:`El grupo ${groupNames.es[derivation.principalGroup]} identificado es la función principal y se expresa mediante ${spanishSuffix ? `el sufijo «${spanishSuffix}»` : "su sufijo característico"}.`,
  } : isNitro ? {
    en:"The mapped N bonded to two O atoms identifies a nitro group. In substitutive nomenclature nitro is cited as a prefix; this name has no principal characteristic suffix.",
    es:"El N asignado unido a dos átomos de O identifica un grupo nitro. En nomenclatura sustitutiva, nitro se cita como prefijo; este nombre no tiene sufijo característico principal.",
  } : isHalogen ? {
    en:"The mapped halogen is bonded to the parent. In substitutive nomenclature it is cited as a prefix; this name has no principal characteristic suffix.",
    es:"El halógeno asignado está unido al padre. En nomenclatura sustitutiva se cita como prefijo; este nombre no tiene sufijo característico principal.",
  } : isAlkoxy ? {
    en:"An ether linkage is present; its alkoxy group is cited as a prefix in this substitutive name.",
    es:"Hay una unión éter; su grupo alcoxi se expresa como prefijo en este nombre sustitutivo.",
  } : {
    en:"The parent structure is identified when no principal characteristic suffix is established.",
    es:"Se identifica la estructura principal cuando no se ha establecido un sufijo característico principal.",
  };
  const decision: PedagogicalDecision = {id:"initial.normative",kind:isFunction?"functional-priority":isNitro||isHalogen||isAlkoxy?"substituent-recognition":"parent-selection",
    family:"reconciled-initial-stage",rule,evidenceSource:"FULL reconciled component and molecular graph; pedagogical presentation policy",
    atomIds:[...new Set([...selected.atomIds,...selected.bondIds.flat()])],bondIds:selected.bondIds,locants:selected.numbering.map(([,n])=>n),result:selected.text,
    nameFragments:[],dependsOn:[],verification:"verified",explanation};
  return {decision,selected,special};
}

/** The normative sequence establishes the type, characteristic group and parent.
 * The choice of which established fact to teach first is a presentation policy. */
/** Reorder rendered stages only when their verified decisions identify an
 * actual dependency. Keep atom/bond selections bound to the renumbered stage. */
export function orderCompositionStages(model: PriorityReasoningModel): PriorityReasoningModel {
  const decisions = [...model.orderingDecisions ?? [],...model.pedagogicalDecisions ?? []];
  if (!decisions.length) return model;
  const owner = new Map<string, number>();
  const duplicate = new Set<string>();
  model.steps.forEach((step,index) => (step.decisionIds ?? []).forEach(id => {
    if (owner.has(id) && owner.get(id) !== index) duplicate.add(id);
    else owner.set(id,index);
  }));
  if (decisions.some(decision => duplicate.has(decision.id)
    || decision.dependsOn.some(id => duplicate.has(id)))) {
    return {...model,steps:[],orderingLimitation:"ambiguous-stage-dependencies"};
  }
  const dependencies = model.steps.map(() => new Set<number>());
  for (const decision of decisions) {
    const index = owner.get(decision.id);
    if (index === undefined || duplicate.has(decision.id)) continue;
    for (const id of decision.dependsOn) {
      const prerequisite = owner.get(id);
      if (prerequisite !== undefined && !duplicate.has(id) && prerequisite !== index) dependencies[index].add(prerequisite);
    }
  }
  const remaining = model.steps.map((_,index) => index), sorted: number[] = [], completed = new Set<number>();
  while (remaining.length) {
    const next = remaining.findIndex(index => [...dependencies[index]].every(id => completed.has(id)));
    if (next < 0) return {...model,steps:[],orderingLimitation:"cyclic-stage-dependencies"};
    const [index] = remaining.splice(next,1);
    sorted.push(index); completed.add(index);
  }
  if (sorted.every((index,position) => index === position)) return model;
  const steps: PriorityReasoningStep[] = [];
  for (const [position,index] of sorted.entries()) {
    const step = model.steps[index], number = String(position+1).padStart(step.number.length,"0");
    const fragmentTargets: Record<string, ReasoningVisualTarget> = {};
    for (const [id,target] of Object.entries(step.fragmentTargets)) {
      let parts: unknown;
      try { parts = JSON.parse(id); } catch { return {...model,steps:[],orderingLimitation:"unremappable-visual-targets"}; }
      if (!Array.isArray(parts) || parts[0] !== step.number || target.stepNumber !== step.number) return {...model,steps:[],orderingLimitation:"unremappable-visual-targets"};
      parts[0] = number;
      const fragmentId = JSON.stringify(parts);
      fragmentTargets[fragmentId] = {...target,stepNumber:number,fragmentId};
    }
    if (step.target && step.target.stepNumber !== step.number) return {...model,steps:[],orderingLimitation:"unremappable-visual-targets"};
    steps.push({...step,number,fragmentTargets,...(step.target ? {target:{...step.target,stepNumber:number}} : {})});
  }
  return {...model,steps};
}

export function buildValidatedPriorityReasoning(input: ValidatedReasoningInput): PriorityReasoningModel {
  if(input.profile!=="iupac-1979-legacy") {
    const limitations=verifyChemicalNameEvidence(input.derivation,input.graph);
    const name=input.activeName??input.derivation.name;
    if(name!==input.derivation.name && !reconcileSystematicName(input.graph,name)
      && presentValidatedSystematicName(input.derivation,input.language).name!==name
      && !Object.values(input.derivation.evidence?.steroidPedagogy?.commonName??{}).includes(name))
      limitations.push("active-name-reconciliation-unavailable");
    if(limitations.length) {
      const inventory={name,sourceName:input.derivation.name,components:[],syntax:[],limitations};
      const coverage=auditPedagogicalCoverage({name,chemicalStatus:"UNVALIDATED",inventory,
        limitations,decisions:[],plan:[],steps:[],componentIds:[]});
      return {name,steps:[],coverage,coverageDecisions:[],pedagogicalDecisions:[]};
    }
  }
  const candidate = input.activeName && input.activeName !== input.derivation.name
    ? reconcileSystematicName(input.graph,input.activeName) : undefined;
  const sameAtoms = (left: readonly number[], right: readonly number[]) => left.length === right.length
    && left.every(id => right.includes(id));
  const sameBonds = (left: readonly (readonly [number,number])[], right: readonly (readonly [number,number])[]) =>
    left.length === right.length && left.every(([a,b]) => right.some(([x,y]) => a === x && b === y || a === y && b === x));
  const sameNumbering = (left: readonly (readonly [number,number|string])[], right: readonly (readonly [number,number|string])[]) => {
    const ordered=right.map(pair=>JSON.stringify(pair)).sort();
    return left.length===right.length && left.map(pair=>JSON.stringify(pair)).sort().every((pair,index)=>pair===ordered[index]);
  };
  // Some parsers derive component IDs from text offsets, which change when
  // the same verified name is translated. Match by graph evidence first and
  // accept the translated model only when the correspondence is one-to-one.
  const candidateIds = new Map<string,string>();
  if(candidate) for(const component of input.derivation.components) {
    const options=candidate.components.filter(other=>other.role===component.role && other.locant===component.locant
      && other.attachmentScope===component.attachmentScope && other.externalMultiplier===component.externalMultiplier
      && sameAtoms(other.atomIds,component.atomIds) && sameBonds(other.bondIds,component.bondIds)
      && sameBonds(other.attachmentBonds??[],component.attachmentBonds??[])
      && sameNumbering(other.numbering,component.numbering)
      && sameNumbering(other.internalNumbering??[],component.internalNumbering??[])
      && sameNumbering(other.scopedInternalNumbering??[],component.scopedInternalNumbering??[])
      && sameNumbering((other.scopedWrittenLocants??[]).map(item=>[item.atomId,item.locant]),
        (component.scopedWrittenLocants??[]).map(item=>[item.atomId,item.locant]))
      && sameNumbering((other.writtenLocants??[]).map(item=>[item.atomId,item.locant]),
        (component.writtenLocants??[]).map(item=>[item.atomId,item.locant])));
    if(options.length===1)candidateIds.set(options[0].id,component.id);
  }
  const normalizedCandidate=candidate && candidateIds.size===candidate.components.length
    ? {...candidate,components:candidate.components.map(component=>({...component,
      id:candidateIds.get(component.id)!,
      parentId:component.parentId ? candidateIds.get(component.parentId)??component.parentId : component.parentId,
      numberingScope:component.numberingScope ? candidateIds.get(component.numberingScope)??component.numberingScope : component.numberingScope,
      equivalenceGroup:component.equivalenceGroup ? candidateIds.get(component.equivalenceGroup)??component.equivalenceGroup : component.equivalenceGroup,
      mappingGroup:component.mappingGroup ? candidateIds.get(component.mappingGroup)??component.mappingGroup : component.mappingGroup}))} : undefined;
  const localized=normalizedCandidate ?? candidate;
  const matching = localized && localized.evidence?.construction === input.derivation.evidence?.construction
    && localized.evidence?.stereo === input.derivation.evidence?.stereo
    && localized.evidence?.parentSelection === input.derivation.evidence?.parentSelection
    && localized.parentSystem === input.derivation.parentSystem
    && localized.principalGroup === input.derivation.principalGroup
    && localized.components.length === input.derivation.components.length
    && input.derivation.components.every(component => {
      const other = localized.components.find(item => item.id === component.id);
      return other && other.role === component.role && other.parentId === component.parentId
        && other.locant === component.locant && other.attachmentScope === component.attachmentScope
        && other.numberingScope === component.numberingScope
        && other.equivalenceGroup === component.equivalenceGroup && other.mappingGroup === component.mappingGroup
        && other.externalMultiplier === component.externalMultiplier
        && sameAtoms(other.atomIds,component.atomIds) && sameBonds(other.bondIds,component.bondIds)
        && sameBonds(other.attachmentBonds ?? [],component.attachmentBonds ?? [])
        && sameNumbering(other.numbering,component.numbering)
        && sameNumbering(other.internalNumbering ?? [],component.internalNumbering ?? [])
        && sameNumbering(other.scopedInternalNumbering ?? [],component.scopedInternalNumbering ?? [])
        && sameNumbering((other.scopedWrittenLocants??[]).map(item=>[item.atomId,item.locant]),
          (component.scopedWrittenLocants??[]).map(item=>[item.atomId,item.locant]))
        && sameNumbering((other.writtenLocants ?? []).map(item=>[item.atomId,item.locant]),
          (component.writtenLocants ?? []).map(item=>[item.atomId,item.locant]));
    });
  const stagedInput = matching ? {...input,displayDerivation:localized} : input;
  const selection = selectValidatedInitialDecision(input);
  const stagedModel = buildValidatedPriorityReasoningStages(stagedInput, selection);
  // Composition consumes the independently reconciled source tree. The display
  // correspondence above is only for presentation and must not rewrite its
  // parser-owned identities before chemical verification.
  const compositionInput = input;
  const ordered = orderCompositionStages(integrateValidatedSubstituentComposition(compositionInput,stagedModel));
  const {orderingDecisions: _orderingDecisions, ...model} = ordered;
  if (model.orderingLimitation) return model;
  if(input.activeName && input.activeName!==input.derivation.name && model.pedagogicalDecisions?.length){
    // The normalized display tree is not a parser-owned chemical proof.
    // Project onto the raw independently reconciled localized inventory.
    const sourceInventory=buildPedagogicalNameInventory(input.derivation,input.graph);
    const localizedInventory=candidate&&matching&&normalizedCandidate
      ? buildPedagogicalNameInventory(candidate,input.graph) : undefined;
    const componentIds=new Map([...candidateIds].map(([local,source])=>[source,local]));
    const projected=candidate&&localizedInventory
      ? projectSubstituentCompositionDecisions({graph:input.graph,source:input.derivation,localized:candidate,
        sourceInventory,localizedInventory,componentIds,decisions:model.pedagogicalDecisions.filter(d=>d.family==="substituent-composition"),
        profile:input.profile??"blue-book-2013",language:input.language}) : [];
    const retained=new Map(projected.map(d=>[d.id,d]));
    const removed=new Set(model.pedagogicalDecisions.filter(d=>d.family==="substituent-composition"&&!retained.has(d.id)).map(d=>d.id));
    model.pedagogicalDecisions=model.pedagogicalDecisions.flatMap(d=>d.family==="substituent-composition"
      ? retained.has(d.id)?[retained.get(d.id)!]:[] : [d]);
    if(removed.size) for(const step of model.steps)
      step.decisionIds=step.decisionIds?.filter(id=>!removed.has(id));
  }
  const doubleBonds = addDoubleBondEvidence({...input, steps:model.steps, source:"FULL"});
  if (doubleBonds.length) model.pedagogicalDecisions = [...model.pedagogicalDecisions ?? [],...doubleBonds];
  // Composition and stage ordering can add controls or move their targets.
  // Apply presentation changes to the final stages and their current IDs.
  const presentationNames=input.language==="es"?new Map([
    ...input.derivation.components.map(c=>[c.id,localizedCitationName(c.text,"es")] as const),
    ...verifiedSpanishComponentNames(input.graph,input.derivation,input.activeName),
  ]):new Map<string,string>();
  summarizePreviouslyExplainedBranches(model.steps,input.derivation,input.graph,input.language,presentationNames);
  model.steps.forEach(consolidateSemanticControls);
  refineRepeatedControlExplanations(model.steps);
  // The stage audit precedes composition integration. Audit the decisions
  // actually attached to the final steps, including graph-backed composition
  // decisions, before making any whole-name coverage assertion.
  if (model.coverage && input.profile === "blue-book-2013") {
    const inventory = model.coverage.inventory;
    const auditDerivation = matching ? localized : input.derivation;
    const decisions = [...new Map([..._orderingDecisions ?? [], ...model.pedagogicalDecisions ?? []]
      .map(decision => [decision.id, decision])).values()];
    if (inventory && auditDerivation && inventory.name === auditDerivation.name) {
      for (const component of auditDerivation.components) {
        if (component.role === "parent") continue;
        for (const [index, written] of [...component.writtenLocants ?? [], ...component.scopedWrittenLocants ?? []].entries()) {
          if ((/^[a-z]+an-\d+-(?:yl|il)$/.test(component.text))
            && !verifiedScopedAlkanylLocant(input.graph,component,written,auditDerivation.name)) continue;
          const unit = inventory.components.find(item => item.id === component.id + ".written." + index);
          const numbering = [...component.numbering, ...component.internalNumbering ?? [], ...component.scopedInternalNumbering ?? []];
          if (!unit || unit.evidence !== "available" || unit.numberingScope !== component.id
            || !numbering.some(([atom, locant]) => atom === written.atomId && locant === written.locant)
            || unit.atomIds.length !== 1 || unit.atomIds[0] !== written.atomId) continue;
          const source = decisions.find(decision => decision.id === "substituent-composition:" + component.id
            && decision.verification === "verified" && decision.atomIds.includes(written.atomId));
          const step = source && model.steps.find(item => item.decisionIds?.includes(source.id));
          if (!source || !step) continue;
          const id = "numbering.written:" + unit.id;
          const alkanyl=namedAlkanylEvidence(input.graph,component);
          const chainSize=alkanyl?.numbering.length;
          const decision: PedagogicalDecision = {
            id, kind:"conventional-numbering", family:"scoped-written-locant",
            rule:"P-14.3", evidenceSource:"Reconciled written locant and scoped atom numbering",
            atomIds:[written.atomId], bondIds:[], locants:[written.locant], numberingScope:component.id, result:String(written.locant),
            nameFragments:[], componentBindings:[nameComponentBinding(unit)], dependsOn:[source.id],
            verification:"verified",
            explanation:{
              en:alkanyl?.token&&alkanyl.token.start===written.start
                ?`The ${chainSize}-carbon substituent is numbered independently. Its bond to the containing group is at C${written.locant}.`
                :`Locant ${written.locant} belongs to the numbering of “${component.text}”.`,
              es:alkanyl?.token&&alkanyl.token.start===written.start
                ?`El sustituyente de ${chainSize} carbonos se numera independientemente. Su enlace al grupo que lo contiene está en C${written.locant}.`
                :`El localizador ${written.locant} pertenece a la numeración de «${component.text}».`,
            },
          };
          decisions.push(decision);
          (step.decisionIds ??= []).push(id);
          if(alkanyl?.token&&alkanyl.token.start===written.start)
            step.explanation=[step.explanation,decision.explanation[input.language]].filter(Boolean).join(" ");
          else step.advancedExplanation = [step.advancedExplanation, decision.explanation[input.language]].filter(Boolean).join(" ");
        }
      }
    }
    if (inventory && auditDerivation && inventory.name === auditDerivation.name) {
      const assembly = completeNameAssemblyDecision(auditDerivation, inventory, input.graph, decisions, model.steps);
      const step = model.steps.find(item => item.decisionIds?.includes("name.scoped-assembly"));
      if (assembly && step && !decisions.some(item => item.id === assembly.id)) {
        step.decisionIds = [...step.decisionIds ?? [], assembly.id];
        step.advancedExplanation = [step.advancedExplanation, assembly.explanation[input.language]].filter(Boolean).join(" ");
        decisions.push(assembly);
      }
    }
    model.coverageDecisions = decisions;
    if (inventory) model.coverage = auditPedagogicalCoverage({
      name: input.activeName ?? input.derivation.name, chemicalStatus: "FULL",
      nameSource: model.coverage.nameSource, profile: model.coverage.profile, inventory,
      decisions, plan: [], componentIds: input.derivation.components.map(component => component.id),
      steps: model.steps.map(step => ({title:step.title, explanation:step.explanation,
        advancedExplanation:step.advancedExplanation, componentIds:step.componentIds,
        decisionIds:step.decisionIds ?? [], primaryDecisionIds:step.primaryDecisionIds})),
    });
  }
  if (model.initialDecision) return model;
  if (input.profile !== "blue-book-2013") {
    const initialLimitation = input.profile === "iupac-1979-legacy" ? "1979-initial-rule-evidence-unavailable" : "active-profile-unavailable";
    return {...model,initialLimitation,steps:model.steps};
  }
  const {decision,selected} = selection;
  if (!decision || !selected) return {...model,initialLimitation:selection.initialLimitation,
    steps:model.steps};
  if (model.steps[0]?.decisionIds?.includes("steroid.common-identity"))
    return {...model,initialLimitation:"retained-common-name-initial-rule-unavailable"};
  const first = model.steps[0];
  if (!first?.componentIds.includes(selected.id) || !first.target?.atomIds.length)
    return {...model,initialLimitation:"initial-visual-target-unavailable"};
  first.decisionIds = [...first.decisionIds ?? [],decision.id];
  first.advancedExplanation = initialDecisionRationale(decision,input.language,first.advancedExplanation);
  return {...model,initialDecision:decision};
}

function integrateValidatedSubstituentComposition(input:ValidatedReasoningInput,model:PriorityReasoningModel):PriorityReasoningModel {
  const {derivation,graph,profile,language}=input;
  if(!profile||input.activeName&&input.activeName!==derivation.name
    &&input.activeName!==presentValidatedSystematicName(derivation,language).name)return model;
  // Component offsets are keyed to the reconciled canonical name; a localized
  // active display name must not invalidate otherwise exact molecular spans.
  const inventory=buildPedagogicalNameInventory(derivation,graph,derivation.name);
  const decisions=deriveSubstituentCompositionDecisions({graph,derivation,inventory,profile,language});
  if(!decisions.length)return model;
  const componentByDecision=new Map(derivation.components.map(component=>[`substituent-composition:${component.id}`,component]));
  const applied:PedagogicalDecision[]=[];
  for(const decision of decisions){
    const component=componentByDecision.get(decision.id);
    if(!component)continue;
    const isRoot=component.parentId==="parent";
    const boundIds=new Set((decision.componentBindings??[]).map(binding=>binding.id));
    const step=model.steps.find(candidate=>candidate.source==="FULL"&&candidate.semanticRole==="substituent-composition"
      &&candidate.componentIds.includes(component.id))
      ??model.steps.find(candidate=>candidate.source==="FULL"&&candidate.semanticRole!=="parent"&&candidate.semanticRole!=="numbering"
        &&candidate.componentIds.includes(component.id))
      ??model.steps.find(candidate=>candidate.source==="FULL"&&candidate.componentIds.some(id=>boundIds.has(id)));
    if(!step)continue;
    (step.decisionIds??=[]).push(decision.id);
    const rootExplanation=localizedComponentExplanation(component,language);
    const childrenExplained=decision.dependsOn.every(id=>{
      const child=componentByDecision.get(id);
      const explanation=child && localizedComponentExplanation(child,language);
      return Boolean(child && explanation && model.steps.some(candidate=>candidate.componentIds.includes(child.id)
        && candidate.explanation.includes(explanation)));
    });
    const alreadyExplained=Boolean(rootExplanation && step.explanation.includes(rootExplanation) && childrenExplained);
    const separateChildren=decision.dependsOn.length>0 && decision.dependsOn.every(id=>{
      const child=componentByDecision.get(id);
      return child && model.steps.some(candidate=>candidate!==step && candidate.source==="FULL"
        && candidate.semanticRole==="substituent-composition" && candidate.componentIds.includes(child.id)
        && Boolean(candidate.explanation.trim()));
    });
    const presented=separateChildren ? decision.localExplanation?.[language]??decision.explanation[language]
      : decision.explanation[language];
    if(isRoot && !alreadyExplained && !step.explanation.includes(presented))
      step.explanation=[step.explanation,presented].filter(Boolean).join(" ");
    {
      const references=[...new Set(decision.rule.split(/\s*;\s*/).filter(Boolean))];
      const why=decision.why?.[language]??"";
      const missing=references.filter(reference=>!why.includes(reference));
      const rationale=`${missing.length?`IUPAC ${missing.join("; ")}. `:""}${why}`.trim();
      if(!step.advancedExplanation?.includes(rationale))step.advancedExplanation=[step.advancedExplanation,rationale].filter(Boolean).join(" ");
      if(isRoot) for(const childId of decision.dependsOn){
        const child=componentByDecision.get(childId);
        if(!child)continue;
        for(const childStep of model.steps.filter(candidate=>candidate.semanticRole==="substituent-composition" && candidate.componentIds.includes(child.id))){
          if(!childStep.advancedExplanation?.includes(rationale))childStep.advancedExplanation=[childStep.advancedExplanation,rationale].filter(Boolean).join(" ");
        }
      }
    }
    applied.push(decision);
  }
  return applied.length?{...model,pedagogicalDecisions:applied}:model;
}

function buildValidatedPriorityReasoningStages(input: ValidatedReasoningInput, initial: ReturnType<typeof selectValidatedInitialDecision>): PriorityReasoningModel {
  const { derivation, graph, language } = input, byId = new Map(derivation.components.map(component => [component.id, component]));
  const displayById = new Map((input.displayDerivation?.components ?? []).map(component => [component.id,component]));
  const parent = byId.get("parent") ?? derivation.components.find(component => component.role === "parent");
  const carbohydrate = derivation.parentSystem === "carbohydrate";
  const suffix = carbohydrate
    ? byId.get("sugar-polyol") ?? byId.get("sugar-open")
    : byId.get("suffix") ?? derivation.components.find(component => component.role === "suffix");
  const displayedComponents:NameComponent[]=[];
  for(const component of derivation.components) {
    if(!component.equivalenceGroup){displayedComponents.push(component);continue;}
    if(displayedComponents.some(c=>c.equivalenceGroup===component.equivalenceGroup))continue;
    const siblings=derivation.components.filter(c=>c.equivalenceGroup===component.equivalenceGroup);
    const amideBranchExplanationEn=siblings.length===2
      ?"The 2 separate branches attach to the same amide nitrogen; di- counts both, not one longer chain."
      :`${siblings.length} separate branches attach to the same amide nitrogen.`;
    const amideBranchExplanationEs=siblings.length===2
      ?"Las 2 ramas separadas se unen al mismo nitrógeno amídico; di- cuenta ambas, no una cadena más larga."
      :`${siblings.length} ramas separadas se unen al mismo nitrógeno amídico.`;
    const groupExplanationEn=siblings.length===2
      ?"This substituent represents 2 separate groups at the parent positions."
      :`This substituent represents ${siblings.length} separate groups at the parent positions.`;
    const groupExplanationEs=siblings.length===2
      ?"Este prefijo representa dos grupos separados en la estructura principal."
      :`Este prefijo representa ${siblings.length} grupos separados en la estructura principal.`;
    const isAmideBranch=siblings.some(sibling=>sibling.attachmentScope==="amide-nitrogen");
    displayedComponents.push({...component,id:component.equivalenceGroup,atomIds:siblings.flatMap(c=>c.atomIds),
      bondIds:siblings.flatMap(c=>c.bondIds),nLocantStarts:siblings.flatMap(c=>c.nLocantStarts??[]),
      explanation:language==="en"?(isAmideBranch?amideBranchExplanationEn:groupExplanationEn)
        :(isAmideBranch?amideBranchExplanationEs:groupExplanationEs),
      explanationEs:isAmideBranch?amideBranchExplanationEs:groupExplanationEs});
  }
  const roots = displayedComponents.filter(component => component.role === "substituent"
    && (!component.parentId || component.parentId === "parent"));
  if (derivation.parentSystem === "purine" && (!input.activeName || input.activeName === derivation.name)) {
    const adaptation = adaptPurineEvidence(graph, derivation);
    if (adaptation) return renderCommonPedagogyModel({ ...input, ...adaptation });
  }
  if (derivation.evidence?.steroidPedagogy) {
    const steroidEvidence = derivation.evidence.steroidPedagogy;
    const commonName = Object.values(steroidEvidence.commonName).find(name => name.toLowerCase() === input.activeName?.toLowerCase());
    if (commonName && input.activeName !== derivation.name) {
      const identity: PedagogicalDecision = { id: "steroid.common-identity", family: "steroid", kind: "retained-identity",
        rule: "common-name-by-audited-steroid-identity", evidenceSource: steroidEvidence.stereo.reference,
        atomIds: graph.atoms.map(a => a.id), bondIds: graph.bonds.map(([a,b]) => [a,b]), locants: [],
        result: commonName, nameFragments: [commonName], dependsOn: [], verification: "verified",
        explanation: { en: `The conventional name ${commonName} identifies the structure whose skeleton, functional groups and specified configurations match the audited reference. The corresponding steroid name is ${derivation.name}.`,
          es: `El nombre común ${commonName} identifica la estructura cuyo esqueleto, grupos funcionales y configuraciones especificadas coinciden con la referencia verificada. Su denominación esteroidea es ${derivation.name}.` } };
      identity.componentBindings = buildPedagogicalNameInventory(derivation,graph,commonName).components.map(nameComponentBinding);
      return renderCommonPedagogyModel({ ...input, decisions: [identity], plan: [{ id: "identity",
        decisionIds: [identity.id], componentIds: parent ? [parent.id] : [],
        title: { en: "Identify the common name", es: "Identificar el nombre común" } }] });
    }
    const steroidDecisions = deriveSteroidPedagogicalDecisions(steroidEvidence);
    const decisions: PedagogicalDecision[] = steroidDecisions.map(item => ({ id: item.id,
      kind: item.kind === "conventional-numbering" ? "conventional-numbering" : item.kind === "unsaturation" ? "unsaturation"
        : item.kind === "side-chain-recognition" ? "side-chain-recognition" : item.kind === "principal-functional-group" ? "functional-priority"
          : item.kind === "subordinate-functional-group" ? "subordinate-functional-group" : item.kind === "functional-multiplicity" ? "functional-multiplicity"
            : item.kind === "stereochemical-orientation" ? "absolute-stereochemistry" : item.kind === "name-assembly" ? "name-assembly" : "parent-recognition",
      family: "steroid", rule: item.rule, evidenceSource: "complete graph isomorphism and steroid family adapter",
      atomIds: item.evidence.atomIds, bondIds: item.evidence.bondIds, locants: item.evidence.locants,
      result: item.result, explanation: item.explanation, why: item.why, nameFragments: item.nameFragments,
      dependsOn: item.dependsOn, verification: item.verification }));
    const decisionIds = (kind: string) => steroidDecisions.filter(item => item.kind === kind).map(item => item.id);
    const inventory = buildPedagogicalNameInventory(derivation,graph,input.activeName ?? derivation.name);
    for (const decision of decisions) {
      const ids = decision.id === "steroid.parent" ? ["parent"]
        : decision.kind === "unsaturation" ? ["steroid.ene-locants","steroid.ene"]
        : decision.id === "steroid.principal-function" ? ["steroid.oxo-locants","steroid.oxo","steroid.oxo-multiplier"]
        : decision.kind === "name-assembly" ? ["name.assembly"] : [];
      decision.componentBindings = inventory.components.filter(c=>ids.includes(c.id)).map(nameComponentBinding);
      if (decision.id === "steroid.parent" && parent) decision.bondIds = parent.bondIds;
      if (decision.kind === "name-assembly") {
        decision.atomIds=graph.atoms.map(a=>a.id);
        decision.bondIds=graph.bonds.map(([a,b])=>[a,b]);
      }
    }
    const rings = displayedComponents.filter(component => component.id.startsWith("steroid-ring-")
      || component.id.startsWith("testosterone-ring-"));
    const fusions = displayedComponents.filter(component => component.id.startsWith("steroid-fusion-")
      || component.id.startsWith("testosterone-fusion-"));
    const locants = displayedComponents.filter(component => component.id.startsWith("steroid-locant-")
      || component.id.startsWith("testosterone-locant-"));
    const testosteroneCoreLocants = Array.from({ length: 17 }, (_, index) => byId.get(`testosterone-locant-${index + 1}`))
      .filter((item): item is NameComponent => Boolean(item));
    const testosteroneCoreAtomIds = testosteroneCoreLocants.flatMap(component => component.atomIds);
    const testosteroneCoreAtomSet = new Set(testosteroneCoreAtomIds);
    const testosteroneCore: NameComponent | undefined = testosteroneCoreLocants.length === 17 && parent
      ? { ...parent, id: "testosterone-androstane-core", text: "C1–C17", label: "C1–C17 steroid nucleus", labelEs: "núcleo esteroideo C1–C17",
        atomIds: testosteroneCoreAtomIds,
        bondIds: graph.bonds.filter(([a,b]) => testosteroneCoreAtomSet.has(a) && testosteroneCoreAtomSet.has(b)).map(([a,b]) => [a,b] as [number,number]),
        numbering: testosteroneCoreLocants.flatMap(component => component.numbering), equivalenceGroup: "testosterone-reasoning-core" }
      : undefined;
    const betaBondSource = byId.get("testosterone-hydroxy-17");
    const betaBondControl = betaBondSource ? { ...betaBondSource, id: "testosterone-17beta-bond", text: "C17–OH",
      label: "C17–OH bond in the steroid reference", labelEs: "enlace C17–OH en la referencia esteroidea",
      equivalenceGroup: "testosterone-reasoning-17beta-bond" } : undefined;
    const functions = displayedComponents.filter(component => component.id.startsWith("steroid-ketone-")
      || component.id.startsWith("steroid-hydroxyl-") || component.id.startsWith("testosterone-carbonyl-")
      || component.id.startsWith("testosterone-hydroxy-"));
    const testosteroneRoute = derivation.evidence.construction === "fused-testosterone-stereo";
    const attachmentDetails = parent ? functions.flatMap(component => {
      const suffix = component.role === "suffix" ? derivation.name.match(/\d+(?:,\d+)*-(?:(?:di|tri)?on[ea])$/)?.[0] : undefined;
      const writtenFragment = suffix ?? (derivation.name.includes(component.text) ? component.text : undefined);
      return numberedAttachmentDecisions({ graph, derivation, parent, components: [component], family: "steroid",
        numberingDecisionId: "steroid.numbering", writtenFragment });
    }) : [];
    decisions.push(...attachmentDetails);
    const plans: PedagogicalStepPlan[] = testosteroneRoute ? [
      { id: "steroid-parent", title: { en: "Identify the steroid skeleton", es: "Identificar el esqueleto esteroideo" },
        decisionIds: ["steroid.parent"], componentIds: ["testosterone-parent", "testosterone-androstane-core", "testosterone-c18", "testosterone-c19",
          ...["A","B","C","D"].map(letter=>`testosterone-ring-${letter}`), ...["ab","bc","cd"].map(edge=>`testosterone-fusion-${edge}`)] },
      { id: "steroid-numbering", title: { en: "Apply conventional numbering", es: "Aplicar la numeración convencional" }, decisionIds: ["steroid.numbering"],
        componentIds: Array.from({length:19},(_,index)=>`testosterone-locant-${index+1}`) },
      { id: "steroid-unsaturation", title: { en: "Locate unsaturation", es: "Localizar la insaturación" }, decisionIds: decisionIds("unsaturation"), componentIds: ["testosterone-unsaturation-4"] },
      { id: "steroid-functions", title: { en: "Identify functions and their multiplicity", es: "Identificar las funciones y su multiplicidad" },
        decisionIds: ["steroid.principal-function", "steroid.hydroxyls"], componentIds: ["testosterone-carbonyl-3", "testosterone-hydroxy-17"] },
      { id: "steroid-stereo", title: { en: "Verify stereochemistry", es: "Verificar la estereoquímica" }, decisionIds: ["steroid.stereochemistry"],
        componentIds: ["testosterone-17beta", "testosterone-global-stereo", "testosterone-17beta-bond"] },
      { id: "steroid-name", title: { en: "Assemble the name", es: "Construir el nombre" }, decisionIds: ["steroid.name-assembly"], componentIds: [] },
    ] : [
      { id: "steroid-parent", title: { en: "Identify the steroid skeleton", es: "Identificar el esqueleto esteroideo" },
        decisionIds: ["steroid.parent"], componentIds: [parent?.id, byId.get("steroid-side-chain")?.id,
          byId.get("testosterone-androstane-core")?.id ?? testosteroneCore?.id, byId.get("steroid-c18")?.id ?? byId.get("testosterone-c18")?.id,
          byId.get("steroid-c19")?.id ?? byId.get("testosterone-c19")?.id, ...rings.map(item=>item.id), ...fusions.map(item=>item.id)].filter((id):id is string=>Boolean(id)) },
      { id: "steroid-numbering", title: { en: "Apply conventional numbering", es: "Aplicar la numeración convencional" }, decisionIds: ["steroid.numbering", "steroid.side-chain"], componentIds: [...locants.map(item=>item.id), ...(byId.has("steroid-side-chain") ? ["steroid-side-chain"] : [])] },
      { id: "steroid-unsaturation", title: { en: "Locate unsaturation", es: "Localizar la insaturación" }, decisionIds: decisionIds("unsaturation"), componentIds: displayedComponents.filter(item=>item.role==="unsaturation").map(item=>item.id) },
      { id: "steroid-functions", title: { en: "Identify functions and their multiplicity", es: "Identificar las funciones y su multiplicidad" },
        decisionIds: ["steroid.principal-function", "steroid.hydroxyls"], componentIds: functions.map(item=>item.id) },
      { id: "steroid-stereo", title: { en: "Verify stereochemistry", es: "Verificar la estereoquímica" }, decisionIds: ["steroid.stereochemistry"],
        componentIds: [byId.get("steroid-stereo")?.id ?? byId.get("testosterone-global-stereo")?.id, byId.get("testosterone-17beta")?.id, betaBondControl?.id].filter((id):id is string=>Boolean(id)) },
      { id: "steroid-name", title: { en: "Assemble the name", es: "Construir el nombre" }, decisionIds: ["steroid.name-assembly"], componentIds: parent?[parent.id]:[] },
    ];
    const functionalStep = plans.find(step => step.id === "steroid-functions");
    if (functionalStep) functionalStep.detailDecisionIds = attachmentDetails.map(d => d.id);
    const model = renderCommonPedagogyModel({ decisions, plan: plans, derivation, graph, language, activeName: input.activeName, profile:input.profile,
      extras: [testosteroneCore, betaBondControl].filter((item):item is NameComponent=>Boolean(item)) });
    if (model.steps.length) return model;
  }
  if(derivation.evidence?.construction==="fused-testosterone-stereo"){
    const rings=["A","B","C","D"].map(letter=>byId.get(`testosterone-ring-${letter}`)).filter((item):item is NameComponent=>Boolean(item));
    const fusions=["ab","bc","cd"].map(label=>byId.get(`testosterone-fusion-${label}`)).filter((item):item is NameComponent=>Boolean(item));
    const locants=Array.from({length:19},(_,index)=>byId.get(`testosterone-locant-${index+1}`)).filter((item):item is NameComponent=>Boolean(item));
    const parent=byId.get("testosterone-parent");
    const c18=byId.get("testosterone-c18"),c19=byId.get("testosterone-c19");
    const c17Hydroxy=byId.get("testosterone-hydroxy-17");
    const coreAtomIds=locants.slice(0,17).flatMap(component=>component.atomIds);
    const coreAtoms=new Set(coreAtomIds);
    const coreBonds=graph.bonds.filter(([a,b])=>coreAtoms.has(a)&&coreAtoms.has(b))
      .map(([a,b])=>a<b?[a,b] as [number,number]:[b,a] as [number,number]);
    // These are presentation-only selections assembled from the validated
    // locant map and graph. The nomenclature grammar remains the single source
    // of chemical identity and name components.
    const steroidCore:NameComponent={...(parent??locants[0]!),id:"testosterone-androstane-core",role:"parent",
      text:"C1–C17",label:"C1–C17 steroid nucleus",labelEs:"núcleo esteroideo C1–C17",
      atomIds:coreAtomIds,bondIds:coreBonds,numbering:locants.slice(0,17).flatMap(component=>component.numbering),
      equivalenceGroup:"testosterone-reasoning-core"};
    const c17HydroxyBondControl=c17Hydroxy?{...c17Hydroxy,id:"testosterone-17beta-bond",text:"C17–OH",
      label:"C17–OH bond in the steroid reference",labelEs:"enlace C17–OH en la referencia esteroidea",
      equivalenceGroup:"testosterone-reasoning-17beta-bond"}:undefined;
    const steps:PriorityReasoningStep[]=[
      makeStep({number:"1",title:language==="en"?"Identify the steroid skeleton":"Identificar el esqueleto esteroideo",
        explanation:language==="en"?"The four fused rings have the 6–6–6–5 pattern, and the C1–C17 core contains 17 carbons: together these identify the gonane skeleton, without angular methyls at C10 or C13. The angular methyl C18 at C13 gives the 18-carbon estrane pattern; adding C19 at C10 identifies the 19-carbon androstane skeleton, whose stem is androst-. The ring pattern alone would not distinguish these steroid skeletons."
          :"Los cuatro anillos fusionados siguen el patrón 6–6–6–5 y el núcleo C1–C17 contiene 17 carbonos: en conjunto corresponden al esqueleto del gonano, sin metilos angulares en C10 ni C13. El metilo angular C18 en C13 da el patrón de 18 carbonos del estrano; al añadir C19 en C10 se identifica el esqueleto de 19 carbonos del androstano, del que procede el tema androst-. El patrón de anillos por sí solo no distingue estos esqueletos esteroideos.",
        components:[...(parent?[parent]:[]),steroidCore,...(c18?[c18]:[]),...(c19?[c19]:[]),...rings,...fusions],derivation,language,graph}),
      makeStep({number:"2",title:language==="en"?"Apply steroid numbering":"Aplicar la numeración esteroidea",
        explanation:language==="en"?"Steroids use a conventional numbering of the skeleton: C1–C17 form the core, C18 is the methyl attached to C13, and C19 is the methyl attached to C10. The hydroxyl is at C17 because its oxygen is bonded to the atom mapped to C17; functional groups do not renumber this skeleton."
          :"Los esteroides usan una numeración convencional del esqueleto: C1–C17 forman el núcleo, C18 es el metilo unido a C13 y C19 el unido a C10. El hidroxilo está en C17 porque su oxígeno se enlaza al átomo asignado a C17; los grupos funcionales no renumeran este esqueleto.",
        components:locants,derivation,language,graph}),
      makeStep({number:"3",title:language==="en"?"Locate the double bond":"Localizar el doble enlace",
        explanation:language==="en"?"The double bond joins C4 and C5. Its locant is 4, the lower-numbered end of the bond, so the unsaturation is written -4-en- in androst-4-en-. C5 is trigonal here and has no tetrahedral 5α/5β descriptor."
          :"El doble enlace une C4 y C5. Su localizador es 4, el extremo de menor número, por lo que la insaturación se expresa como -4-en- en androst-4-en-. En esta estructura C5 es trigonal y no lleva descriptor tetraédrico 5α/5β.",
        components:[byId.get("testosterone-unsaturation-4")].filter((item):item is NameComponent=>Boolean(item)),derivation,language,graph}),
      makeStep({number:"4",title:language==="en"?"Identify the functional groups and their priority":"Identificar los grupos funcionales y su prioridad",
        explanation:language==="en"?"C3 bears a ketone (C=O), and C17 bears a hydroxyl (–OH). For this combination of steroid functions, the ketone takes the suffix -one with locant 3 and the alcohol is named with the prefix 17-hydroxy-. The C4=C5 unsaturation is indicated separately by -4-en-; it does not displace the ketone suffix."
          :"C3 lleva una cetona (C=O) y C17 un hidroxilo (–OH). En esta combinación de funciones esteroideas, la cetona aporta el sufijo -ona con el localizador 3 y el alcohol se nombra con el prefijo 17-hidroxi-. La insaturación C4=C5 se indica aparte con -4-en-; no desplaza el sufijo de cetona.",
        components:[byId.get("testosterone-carbonyl-3"),byId.get("testosterone-hydroxy-17")].filter((item):item is NameComponent=>Boolean(item)),derivation,language,graph}),
      makeStep({number:"5",title:language==="en"?"Check the stereochemistry":"Comprobar la estereoquímica",
        explanation:language==="en"?"In the conventional steroid projection, β is the face assigned to groups above the reference plane and α to the opposite face. The graph’s C17 tetrahedral configuration matches the independently audited testosterone reference, as do the other five specified tetrahedral centres; that reference places C17–OH on the β face. This is not inferred from a rotated 2D drawing or equated with R/S."
          :"En la proyección esteroidea convencional, β designa la cara situada sobre el plano de referencia y α la cara opuesta. La configuración tetraédrica C17 del grafo coincide con la referencia independiente auditada de testosterona, al igual que los otros cinco centros tetraédricos especificados; esa referencia sitúa C17–OH en la cara β. No se deduce de un dibujo 2D rotado ni se equipara con R/S.",
        components:[byId.get("testosterone-17beta"),...(c17HydroxyBondControl?[c17HydroxyBondControl]:[]),byId.get("testosterone-global-stereo")].filter((item):item is NameComponent=>Boolean(item)),derivation,language,graph}),
      makeStep({number:"6",title:language==="en"?"Build the name":"Construir el nombre",
        explanation:language==="en"?"Assemble the validated hydroxyl prefix, androstane stem, unsaturation, and ketone suffix in that order. The common name is testosterone."
          :"Se ensamblan, en ese orden, el prefijo hidroxilo, el tema androstano, la insaturación y el sufijo de cetona. El nombre común es testosterona.",
        components:[],derivation,language,graph}),
    ];
    return {name:language==="en"?"17β-hydroxyandrost-4-en-3-one":"17β-hidroxiandrost-4-en-3-ona",steps};
  }
  if(derivation.evidence?.construction==="fused-steroid-family-stereo"){
    const rings=["A","B","C","D"].map(letter=>byId.get(`steroid-ring-${letter}`)).filter((item):item is NameComponent=>Boolean(item));
    const fusions=[1,2,3].map(index=>byId.get(`steroid-fusion-${index}`)).filter((item):item is NameComponent=>Boolean(item));
    const c18=byId.get("steroid-c18"),c19=byId.get("steroid-c19"),locants=byId.get("steroid-locants"),stereo=byId.get("steroid-stereo");
    const priorityLocants=[5,10,13,17].map(locant=>byId.get(`steroid-locant-${locant}`)).filter((item):item is NameComponent=>Boolean(item));
    const descriptor=derivation.name.match(/^5[αβξ]/)?.[0]??"5ξ",androstane=/androst/.test(derivation.name);
    const steps:PriorityReasoningStep[]=[
      makeStep({number:"1",title:language==="en"?"Recognize the steroid skeleton":"Reconocer el esqueleto esteroideo",
        explanation:language==="en"?`The molecular graph is a saturated ${androstane?"C19H32":"C18H30"} tetracycle with a 6–6–6–5 ring path.`
          :`El grafo molecular es un tetraciclo saturado ${androstane?"C19H32":"C18H30"} con anillos 6–6–6–5.`,components:parent?[parent]:[],derivation,language,graph}),
      makeStep({number:"2",title:language==="en"?"Identify the four rings":"Identificar los cuatro anillos",
        explanation:language==="en"?"Rings A–D and their shared edges are identified from the graph, independently of drawing orientation."
          :"Los anillos A–D y sus enlaces compartidos se identifican en el grafo, sin depender de la orientación del dibujo.",components:rings,derivation,language,graph}),
      makeStep({number:"3",title:language==="en"?"Number the steroid core":"Numerar el núcleo esteroideo",
        explanation:language==="en"?"Conventional locants C1–C17 are mapped to the actual atoms; the numbering does not shift when angular methyls are present."
          :"Los localizadores convencionales C1–C17 se asignan a los átomos reales y no cambian al añadir metilos angulares.",components:[...(locants?[locants]:[]),...fusions,...priorityLocants],derivation,language,graph}),
      makeStep({number:"4",title:language==="en"?"Locate C18":"Localizar C18",
        explanation:language==="en"?"C18 is the terminal methyl attached to C13 in both estrane and androstane."
          :"C18 es el metilo terminal unido a C13 tanto en estrano como en androstano.",components:c18?[c18]:[],derivation,language,graph}),
      makeStep({number:"5",title:language==="en"?"Choose the parent family":"Elegir la familia principal",
        explanation:language==="en"?androstane?"C19 is attached to C10, so this graph is androstane.":"C10 has no angular methyl; with C18 at C13, this graph is estrane."
          :androstane?"C19 está unido a C10, por lo que el grafo corresponde a androstano.":"C10 no tiene metilo angular; con C18 en C13, el grafo corresponde a estrano.",components:c19?[c19]:[],derivation,language,graph}),
      makeStep({number:"6",title:language==="en"?"Check fusion stereochemistry":"Comprobar la estereoquímica de las uniones",
        explanation:language==="en"?"The reference comparison checks all specified fusion configurations globally; it does not reuse gonane R/S labels."
          :"La comparación de referencia comprueba globalmente las configuraciones especificadas de las uniones; no reutiliza etiquetas R/S del gonano.",components:stereo?[stereo]:[],derivation,language,graph}),
      makeStep({number:"7",title:language==="en"?"Interpret C5":"Interpretar C5",
        explanation:(stereo?localizedComponentExplanation(stereo,language):undefined)??(language==="en"?`The audited designation is ${descriptor}.`:`La designación auditada es ${descriptor}.`),components:[],derivation,language,graph}),
      makeStep({number:"8",title:language==="en"?"Build the semisystematic name":"Construir el nombre semisistemático",
        explanation:language==="en"?"Place the verified 5α, 5β or 5ξ descriptor before estrane or androstane."
          :"Anteponer el descriptor 5α, 5β o 5ξ verificado a estrano o androstano.",components:[],derivation,language,graph}),
    ];
    return {name:derivation.name,steps};
  }
  if(derivation.evidence?.construction==="fused-gonane-stereo"){
    const rings=["A","B","C","D"].map(letter=>byId.get(`gonane-ring-${letter}`)).filter((item):item is NameComponent=>Boolean(item));
    const fusions=[1,2,3].map(index=>byId.get(`gonane-fusion-${index}`)).filter((item):item is NameComponent=>Boolean(item));
    const locants=byId.get("gonane-locants"),stereo=byId.get("gonane-stereo"),descriptor=derivation.name.match(/^5[αβξ]/)?.[0]??"";
    const steps:PriorityReasoningStep[]=[
      makeStep({number:"1",title:language==="en"?"Recognize the saturated polycycle":"Reconocer el policiclo saturado",
        explanation:language==="en"?"The graph is a neutral, saturated, all-carbon polycycle with formula C17H28."
          :"El grafo es un policiclo neutro, saturado y formado solo por carbono, con fórmula C17H28.",components:parent?[parent]:[],derivation,language,graph}),
      makeStep({number:"2",title:language==="en"?"Identify rings A–D":"Identificar los anillos A–D",
        explanation:language==="en"?"Four actual cycles have sizes 6, 6, 6 and 5; the smaller ring is D."
          :"Se verifican cuatro ciclos reales de tamaños 6, 6, 6 y 5; el anillo menor es D.",components:rings,derivation,language,graph}),
      makeStep({number:"3",title:language==="en"?"Locate the fused junctions":"Localizar las uniones fusionadas",
        explanation:language==="en"?"The shared bonds are C5–C10, C8–C9 and C13–C14; each selection targets its graph bond."
          :"Los enlaces compartidos son C5–C10, C8–C9 y C13–C14; cada selección apunta al enlace real del grafo.",components:fusions,derivation,language,graph}),
      makeStep({number:"4",title:language==="en"?"Select the gonane parent":"Elegir el esqueleto gonánico",
        explanation:language==="en"?"The unsubstituted saturated tetracyclic steroid parent is gonane under the 1989 steroid recommendations; this is not asserted to be a 2013 PIN."
          :"El hidrocarburo esteroideo tetracíclico saturado y sin sustituyentes se denomina gonano según las recomendaciones esteroideas de 1989; no se afirma que sea un PIN de 2013.",components:parent?[parent]:[],derivation,language,graph}),
      makeStep({number:"5",title:language==="en"?"Apply steroid numbering":"Aplicar la numeración esteroidea",
        explanation:language==="en"?"Conventional locants are mapped explicitly to graph atom IDs, independent of drawing coordinates."
          :"Los localizadores convencionales se vinculan explícitamente con los ID de átomos, sin depender de las coordenadas del dibujo.",components:locants?[locants]:[],derivation,language,graph}),
      makeStep({number:"6",title:language==="en"?"Audit specified stereochemistry":"Auditar la estereoquímica especificada",
        explanation:language==="en"?"Only stereochemistry present in the audited isomeric reference is used; absent information is not filled in."
          :"Solo se utiliza la estereoquímica presente en la referencia isomérica auditada; la información ausente no se completa.",components:stereo?[stereo]:[],derivation,language,graph}),
      makeStep({number:"7",title:language==="en"?"Choose the C5 descriptor":"Elegir el descriptor de C5",
        explanation:(stereo?localizedComponentExplanation(stereo,language):undefined)??(language==="en"?`The verified designation is ${descriptor}.`: `La designación verificada es ${descriptor}.`),components:stereo?[stereo]:[],derivation,language,graph}),
      makeStep({number:"8",title:language==="en"?"Build the name":"Construir el nombre",
        explanation:language==="en"?"Place the C5 α, β or ξ descriptor before gonane, or use the independently reconciled Spanish form gonano."
          :"Se antepone a gonano el descriptor α, β o ξ de C5, validado de forma independiente en el nombre español.",components:[...(parent?[parent]:[]),...(stereo?[stereo]:[])],derivation,language,graph}),
    ];
    return {name:derivation.name,steps};
  }
  if(derivation.evidence?.construction==="fused-decalin"){
    const adaptation=adaptDecalinEvidence(graph,derivation);
    if(adaptation)return renderCommonPedagogyModel({decisions:adaptation.decisions,plan:adaptation.plan,derivation,graph,language,activeName:input.activeName});
  }
  if(derivation.evidence?.construction==="fused-naphthalene"){
    const adaptation=adaptNaphthaleneEvidence(graph,derivation);
    if(adaptation){
      const reference=parent??displayedComponents.find(component=>component.id==="parent");
      const rings=(graph.rings??[]).filter(ring=>ring.kind==="aromatic"&&ring.atomIds.length===6&&ring.atomIds.every(id=>derivation.parentAtomIds.includes(id)));
      const fusionAtoms=rings.length===2?rings[0]!.atomIds.filter(id=>rings[1]!.atomIds.includes(id)):[];
      const shared=graph.bonds.find(([a,b])=>fusionAtoms.includes(a)&&fusionAtoms.includes(b));
      const extras:NameComponent[]=[...rings.map((ring,index)=>({...(reference??derivation.components[0]!),id:`fused-ring:${index+1}`,text:language==="en"?`aromatic ring ${index+1}`:`anillo aromático ${index+1}`,role:"parent" as const,language,
        atomIds:[...ring.atomIds],bondIds:graph.bonds.filter(([a,b])=>ring.atomIds.includes(a)&&ring.atomIds.includes(b)).map(([a,b])=>[a,b] as [number,number]),numbering:[],start:0,end:derivation.name.length,
        label:language==="en"?`Aromatic ring ${index+1}`:`Anillo aromático ${index+1}`,labelEs:`Anillo aromático ${index+1}`})),
        ...(fusionAtoms.length? [{...(reference??derivation.components[0]!),id:"fusion-atoms",text:language==="en"?"fusion atoms":"átomos de fusión",role:"parent" as const,language,atomIds:fusionAtoms,bondIds:shared?[[shared[0],shared[1]] as [number,number]]:[],numbering:[],start:0,end:derivation.name.length,
          label:language==="en"?"Fusion atoms":"Átomos de fusión",labelEs:"Átomos de fusión"}]:[]),
        ...(shared? [{...(reference??derivation.components[0]!),id:"fusion-bonds",text:language==="en"?"shared fusion bond":"enlace de fusión compartido",role:"parent" as const,language,atomIds:[...fusionAtoms],bondIds:[[shared[0],shared[1]] as [number,number]],numbering:[],start:0,end:derivation.name.length,
          label:language==="en"?"Shared fusion bond":"Enlace de fusión compartido",labelEs:"Enlace de fusión compartido"}]:[]),
      ];
      return renderCommonPedagogyModel({decisions:adaptation.decisions,plan:adaptation.plan,derivation,graph,language,activeName:input.activeName,extras});
    }
  }
  if(derivation.evidence?.construction==="fused-tricyclic-stereo"){
    const rings=displayedComponents.filter(component=>component.id.startsWith("fused-ring-"));
    const junctions=displayedComponents.filter(component=>component.id.startsWith("fusion-junction-"));
    const descriptor=byId.get("stereo-descriptor");
    const topology=graph.fusedRingSystemStereo?.topology;
    const layout=topology==="linear"?language==="en"?"linear":"lineal":language==="en"?"angular":"angular";
    const steps:PriorityReasoningStep[]=[makeStep({number:"1",title:language==="en"?"Tricyclic parent":"Estructura tricíclica principal",
      explanation:language==="en"?`The parent contains three saturated six-membered rings in a ${layout} arrangement.`
        :`La estructura principal contiene tres anillos saturados de seis miembros en disposición ${layout}.`,
      components:[...(parent?[parent]:[]),...rings],derivation,language,graph})];
    junctions.forEach((junction,index)=>steps.push(makeStep({number:String(steps.length+1),
      title:language==="en"?`Fusion ${index+1}`:`Fusión ${index+1}`,
      explanation:localizedComponentExplanation(junction,language)??(language==="en"
        ?"This control identifies only the two fusion atoms and their shared bond."
        :"Este control identifica solo los dos átomos de fusión y su enlace compartido."),
      components:[junction],derivation,language,graph})));
    if(descriptor)steps.push(makeStep({number:String(steps.length+1),title:language==="en"?"Global stereochemistry":"Estereoquímica global",
      explanation:localizedComponentExplanation(descriptor,language)??(language==="en"
        ?"The four absolute descriptors are validated as one global stereochemical identity across both junctions."
        :"Los cuatro descriptores absolutos se validan como una sola identidad estereoquímica global en ambas uniones."),
      components:[descriptor,...junctions],derivation,language,graph}));
    steps.push(makeStep({number:String(steps.length+1),title:language==="en"?"Build the name":"Construcción del nombre",
      explanation:language==="en"?"Name the retained tricyclic parent and its hydrogenation state; include the absolute fusion descriptors only when the complete global identity is verified."
        :"Se nombra el sistema tricíclico retenido y su estado de hidrogenación; los descriptores absolutos de fusión se incluyen solo cuando se verifica la identidad global completa.",
      components:[...(parent?[parent]:[]),...junctions,...(descriptor?[descriptor]:[])],derivation,language,graph}));
    return {name:derivation.name,steps};
  }
  const parentAtomIds=new Set(byId.get("parent")?.atomIds??[]);
  const ringBoundSuffixHydroxylCount=(byId.get("suffix")?.atomIds??[]).filter(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"
    &&graph.bonds.some(([a,b,order])=>order===1&&(a===id&&parentAtomIds.has(b)||b===id&&parentAtomIds.has(a)))).length;
  const aromaticAminoalcoholSubstituent=roots.some(root=>{
    const nested=derivation.components.filter(component=>component.parentId===root.id);
    return nested.some(component=>component.locant!==undefined&&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"))
      &&nested.some(component=>component.locant!==undefined&&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="N"));
  })&&(graph.rings??[]).some(ring=>ring.kind==="aromatic"&&ring.atomIds.every(id=>parentAtomIds.has(id)))
    &&ringBoundSuffixHydroxylCount>=1;
  const stereoComponents = derivation.components.filter(component => /stereo|cip|anomer|series/i.test(component.id));
  const descendants = derivation.components.filter(component => !stereoComponents.includes(component) && (component.role === "prefix"
    || component.role === "substituent" && component.parentId && component.parentId !== "parent"));
  const stages: Omit<Parameters<typeof makeStep>[0], "number" | "derivation" | "language" | "graph">[] = [];
  let initialStageAdded = false;
  const addStage = (stage: typeof stages[number]) => {
    if (!initialStageAdded && initial.decision && initial.selected && !initial.special
      && stage.components.some(component => component.id === initial.selected!.id)) {
      stages.unshift(stage);
      initialStageAdded = true;
    } else stages.push(stage);
  };
  if (suffix) {
    const elements = new Map(graph.atoms.map(atom => [atom.id, atom.element ?? "C"]));
    const characteristicBonds = graph.bonds.filter(([a,b])=>suffix.atomIds.includes(a)&&suffix.atomIds.includes(b));
    const ester=derivation.principalGroup==="ester" && characteristicBonds.some(([a,b,o])=>o===1
      && (elements.get(a)==="C"&&elements.get(b)==="O" || elements.get(a)==="O"&&elements.get(b)==="C"));
    const hydroxyPrefix = derivation.components.some(component => component.role === "prefix"
      && (component.citationKey==="hydroxy"||/hydroxy|hidroxi/i.test(component.text))
      && component.atomIds.some(id => elements.get(id) === "O"));
    const priorityDetail = derivation.principalGroup === "amide" && hydroxyPrefix
      ? language === "en" ? " The amide has priority over the hydroxyl group, so hydroxy- is expressed as a prefix while amide supplies the suffix."
        : " La amida tiene prioridad sobre el grupo hidroxilo: hidroxi- se expresa como prefijo y la amida aporta el sufijo."
      : "";
    const aminePrefix=derivation.principalGroup==="amide" && derivation.components.some(component=>component.role==="prefix"&&component.text==="amino");
    const amineNitrogen = derivation.principalGroup === "amine"
      ? suffix.atomIds.find(id => elements.get(id) === "N") : undefined;
    const amineCarbonSubstituents = amineNitrogen === undefined ? 0 : graph.bonds.filter(([a,b,order]) => order === 1
      && (a === amineNitrogen && elements.get(b) === "C" || b === amineNitrogen && elements.get(a) === "C")).length;
    const amineClass = amineCarbonSubstituents === 1 ? "primary" : amineCarbonSubstituents === 2 ? "secondary"
      : amineCarbonSubstituents === 3 ? "tertiary" : undefined;
    const amineClassDetail = amineClass
      ? language === "en" ? ` The amine is ${amineClass}: its nitrogen is bonded to ${["one carbon-based group","two carbon-based groups","three carbon-based groups"][amineCarbonSubstituents-1]}.`
        : ` La amina es ${amineClass === "primary" ? "primaria" : amineClass === "secondary" ? "secundaria" : "terciaria"}: su nitrógeno está unido a ${["un grupo carbonado","dos grupos carbonados","tres grupos carbonados"][amineCarbonSubstituents-1]}.`
      : "";
    const aromaticParent=byId.get("parent");
    const parentAtomSet=new Set(aromaticParent?.atomIds??[]);
    const hasAromaticParentRing=(graph.rings??[]).some(ring=>ring.kind==="aromatic"&&ring.atomIds.every(id=>parentAtomSet.has(id)));
    const ringHydroxyls=hasAromaticParentRing?suffix.atomIds.filter(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"
      &&graph.bonds.some(([a,b,order])=>order===1&&(a===id&&parentAtomSet.has(b)||b===id&&parentAtomSet.has(a)))):[];
    const sideHydroxy=hasAromaticParentRing?derivation.components.filter(component=>component.role==="prefix"
      &&(component.citationKey==="hydroxy"||/hydroxy|hidroxi/i.test(component.text))&&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"
        &&!parentAtomSet.has(id))):[];
    const countWord=language==="en"?(ringHydroxyls.length===1?"One":ringHydroxyls.length===2?"Two":String(ringHydroxyls.length))
      :(ringHydroxyls.length===1?"Un":ringHydroxyls.length===2?"Dos":String(ringHydroxyls.length));
    const suffixHydroxyls=derivation.principalGroup==="alcohol" ? suffix.atomIds.flatMap(id=>{
      const group=hydroxylPresentation([id],graph,derivation.components,language);
      return group?[group]:[];
    }):[];
    const prefixHydroxyls=derivation.principalGroup==="alcohol" ? [...new Set(derivation.components
      .filter(c=>c.role==="prefix"&&c.atomIds.length===1).flatMap(c=>{
        const group=hydroxylPresentation(c.atomIds,graph,derivation.components,language);
        return group?[group.oxygen]:[];
      }))].filter(id=>!suffix.atomIds.includes(id)):[];
    const hydroxylExplanation=suffixHydroxyls.length && !(ringHydroxyls.length && sideHydroxy.length) ? (()=>{
      const phenolic=suffixHydroxyls.filter(g=>g.aromatic).length, aliphatic=suffixHydroxyls.length-phenolic;
      const types=language==="en"
        ? [phenolic?`${phenolic} phenolic`:null,aliphatic?`${aliphatic} aliphatic`:null].filter(Boolean).join(" and ")
        : [phenolic?`${phenolic} fenólico${phenolic===1?"":"s"}`:null,aliphatic?`${aliphatic} alifático${aliphatic===1?"":"s"}`:null].filter(Boolean).join(" y ");
      return language==="en"
        ? `The suffix ${suffix.text} identifies ${suffixHydroxyls.length} hydroxyl ${suffixHydroxyls.length === 1 ? "group" : "groups"} (${types}).${prefixHydroxyls.length ? ` The remaining ${prefixHydroxyls.length === 1 ? "hydroxyl group uses a hydroxy- prefix" : `${prefixHydroxyls.length} hydroxyl groups use hydroxy- prefixes`}.` : ""}`
        : `El sufijo ${suffix.text} identifica ${suffixHydroxyls.length} ${suffixHydroxyls.length === 1 ? "grupo" : "grupos"} hidroxilo (${types}).${prefixHydroxyls.length ? ` ${prefixHydroxyls.length === 1 ? "El hidroxilo restante se cita con hidroxi-" : `Los otros ${prefixHydroxyls.length} hidroxilos se citan con hidroxi-`}.` : ""}`;
    })():undefined;
    const functionalExplanation=aminePrefix
      ? language==="en"?"Amide is the principal group. It takes priority over the amine, so amide uses the suffix and the amine is cited as amino-."
        : "La amida es la función principal y tiene prioridad sobre la amina: aporta el sufijo y la amina se cita como «amino-»."
      : hydroxylExplanation ? hydroxylExplanation
      : ringHydroxyls.length>=1&&sideHydroxy.length
        ?language==="en"?`Under P-41, phenolic and alcoholic hydroxyl groups belong to the same hydroxy-compound class; neither has separate seniority. ${countWord} hydroxyl group${ringHydroxyls.length===1?"":"s"} bonded directly to the aromatic ring ${ringHydroxyls.length===1?"is":"are"} expressed by the ${derivation.components.find(c=>c.id==="suffix")?.text??"polyol"} suffix (${ringHydroxyls.length}). ${sideHydroxy.length===1?"One additional hydroxyl group on a side chain is":`${sideHydroxy.length} additional hydroxyl groups on side chains are`} cited as hydroxy- prefixes.`
          :`Según P-41, los grupos hidroxilo fenólicos y alcohólicos pertenecen a la misma clase de compuestos hidroxilados; no tienen prioridades separadas. ${countWord} grupo${ringHydroxyls.length===1?"":"s"} hidroxilo unido${ringHydroxyls.length===1?"":"s"} directamente al anillo aromático ${ringHydroxyls.length===1?"se expresa":"se expresan"} mediante el sufijo ${derivation.components.find(c=>c.id==="suffix")?.text??"poliol"} (${ringHydroxyls.length}). ${sideHydroxy.length===1?"El hidroxilo de la cadena lateral se cita como prefijo hidroxi-":`Los ${sideHydroxy.length} hidroxilos de las cadenas laterales se citan como prefijos hidroxi-`}.`
      : derivation.principalGroup === "ester"
        ? language === "en" ? "In English, the alcohol-derived group comes first, followed by the acid-derived component."
          : "En español, el componente derivado del ácido va primero, seguido de «de» y del grupo procedente del alcohol."
      : language==="en"?`The principal functional group is ${groupNames.en[derivation.principalGroup]} and it is expressed by its characteristic suffix.`
        : `La función principal es ${groupNames.es[derivation.principalGroup]} y se expresa mediante su sufijo característico.`;
    addStage({ title: language === "en" ? "Principal functional group" : "Grupo funcional principal",
      explanation: functionalExplanation+priorityDetail+amineClassDetail,
      components: [suffix, ...derivation.components.filter(c=>c.role==="suffix" && c.parentId===suffix.id)] });
  }
  if (derivation.principalGroup === "none") {
    if(initial.decision?.rule.includes("P-63.2.2")&&initial.selected)
      addStage({title:language==="en"?"Function expressed as a prefix":"Función expresada como prefijo",
        explanation:initial.decision.explanation[language],components:[initial.selected]});
    const nitro = derivation.components.filter(component => component.role === "prefix" && /nitro$/.test(component.text)
      && component.atomIds.some(id => graph.atoms.find(atom => atom.id === id)?.element === "N"
        && component.atomIds.filter(other => graph.atoms.find(atom => atom.id === other)?.element === "O"
          && graph.bonds.some(([a,b]) => a === id && b === other || a === other && b === id)).length === 2));
    if (nitro.length) addStage({title:language === "en" ? "Function expressed as a prefix" : "Función expresada como prefijo",
      explanation:language === "en" ? "The nitro functional group is cited as a prefix; this name has no principal characteristic group expressed by a suffix."
        : "El grupo funcional nitro se cita como prefijo; este nombre no tiene un grupo característico principal expresado mediante sufijo.",
      components:nitro});
  }
  if (parent) {
    const ring = (graph.rings ?? []).find(candidate => candidate.atomIds.length >= 3 && candidate.atomIds.every(id => parent.atomIds.includes(id)));
    const carbonCount = parent.atomIds.filter(id => graph.atoms.find(atom => atom.id === id)?.element === "C").length;
    const rootRing = roots.find(root => (graph.rings ?? []).some(candidate => candidate.atomIds.length >= 3 && candidate.atomIds.every(id => root.atomIds.includes(id))));
    const rule = /P-\d+(?:\.\d+)+/.exec(parent.explanation)?.[0];
    const aromaticParentRing=(graph.rings??[]).find(candidate=>candidate.kind==="aromatic"&&candidate.atomIds.every(id=>parent.atomIds.includes(id)));
    const parentRingOxygens=derivation.principalGroup==="alcohol"&&aromaticParentRing&&suffix?suffix.atomIds.filter(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"
      &&aromaticParentRing.atomIds.some(parentId=>graph.bonds.some(([a,b,order])=>order===1&&(a===id&&b===parentId||b===id&&a===parentId)))):[];
    const hydroxyOnSubstituent=Boolean(aromaticParentRing)&&derivation.components.some(component=>component.role==="prefix"
      &&(component.citationKey==="hydroxy"||/hydroxy|hidroxi/i.test(component.text))
      &&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"&&!parent.atomIds.includes(id)));
    const hydroxyAlternatives=parentRingOxygens.length>=1&&hydroxyOnSubstituent
      ?roots.flatMap(root=>{
        const core=derivation.components.find(component=>component.parentId===root.id&&component.role==="prefix"
          &&component.id.endsWith("-core")&&component.atomIds.length>0
          &&component.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
        if(!core)return [];
        const coreAtoms=new Set(core.atomIds);
        const hydroxyls=derivation.components.filter(component=>component.role==="prefix"
          &&(component.citationKey==="hydroxy"||/hydroxy|hidroxi/i.test(component.text))
          &&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"&&!parent.atomIds.includes(id))
          &&component.atomIds.some(id=>graph.bonds.some(([a,b,order])=>order===1&&((a===id&&coreAtoms.has(b))||(b===id&&coreAtoms.has(a))))));
        return hydroxyls.length?[hydroxyls.length]:[];
      }):[];
    const maximumChainHydroxyls=hydroxyAlternatives.length?Math.max(...hydroxyAlternatives):0;
    const parentReason=parentRingOxygens.length>maximumChainHydroxyls
      ?language==="en"?`P-44.1.1 selects the parent that can express the most hydroxyl groups by suffix: the aromatic ring carries ${parentRingOxygens.length}, while each attached carbon chain carries at most ${maximumChainHydroxyls}.`
        :`P-44.1.1 selecciona la estructura principal que puede expresar mediante sufijo más grupos hidroxilo: el anillo aromático lleva ${parentRingOxygens.length} y cada cadena carbonada lateral, como máximo, ${maximumChainHydroxyls}.`
      :parentRingOxygens.length===maximumChainHydroxyls&&maximumChainHydroxyls>0
        ?language==="en"?`P-44.1.1 ties the ring and attached carbon-chain alternatives at ${parentRingOxygens.length} suffix hydroxyl group${parentRingOxygens.length===1?"":"s"} each. Both have carbon as the senior atom; P-44.1.2.2 prefers the ring over the chain.`
          :`P-44.1.1 empata el anillo y las cadenas carbonadas laterales con ${parentRingOxygens.length} grupo${parentRingOxygens.length===1?"":"s"} hidroxilo${parentRingOxygens.length===1?"":"s"} expresable${parentRingOxygens.length===1?"":"s"} mediante sufijo. Ambas alternativas tienen carbono como átomo senior; P-44.1.2.2 da preferencia al anillo sobre la cadena.`
        :undefined;
    const fusedTricyclicParent=derivation.evidence?.construction==="fused-tricyclic-arene"
      ?language==="en"
        ?`${parent.explanation}${derivation.principalGroup==="alcohol"?` The hydroxy group at parent locant ${suffix?.locant} is expressed by the alcohol suffix.`:""}`
        :`${parent.explanationEs??parent.explanation}${derivation.principalGroup==="alcohol"?` El grupo hidroxi del localizador ${suffix?.locant} se expresa mediante el sufijo de alcohol.`:""}`
      :undefined;
    const explanation = fusedTricyclicParent
      ?fusedTricyclicParent
      : parentReason
      ?parentReason
      : parentRingOxygens.length>=1&&hydroxyOnSubstituent
      ?language==="en"?`The reconciled name places ${parentRingOxygens.length} suffix-expressed hydroxyl group${parentRingOxygens.length===1?"":"s"} on this aromatic parent. P-41 does not rank phenolic hydroxyls above alcoholic hydroxyls; the available parent-selection evidence does not compare all alternatives.`
        :`El nombre conciliado expresa ${parentRingOxygens.length} grupo${parentRingOxygens.length===1?"":"s"} hidroxilo mediante sufijo en este padre aromático. P-41 no sitúa los hidroxilos fenólicos por encima de los alcohólicos; la evidencia disponible no compara todas las alternativas de padre.`
      : derivation.evidence
      ? language==="es"?parent.explanationEs??parent.explanation:parent.explanation
      : derivation.principalGroup === "none"
      ? language === "en" ? parent.explanation : parent.explanationEs ?? parent.explanation
      : derivation.principalGroup === "amide" && roots.some(root => root.locant === "N")
      ? language === "en" ? "The amide is the parent; N- marks substitution on its nitrogen."
        : "La amida forma la estructura principal; N- indica que el sustituyente se une a su nitrógeno."
      : ring && derivation.principalGroup === "carboxylicAcid"
        ? language === "en" ? `The ring is the parent structure; the carboxyl carbon remains outside the ring.${rule ? ` (${rule})` : ""}`
          : `El anillo es la estructura principal; el carbono carboxílico queda fuera del anillo.${rule ? ` (${rule})` : ""}`
        : language === "en" ? `The selected parent is the ${ring ? "cyclic system" : `acyclic ${carbonCount}-carbon chain`}${rootRing ? "; the attached ring is a substituent" : ""}.${rule ? ` (${rule})` : ""}`
          : `El padre seleccionado es ${ring ? "el sistema cíclico" : `la cadena acíclica de ${carbonCount} carbonos`}${rootRing ? "; el anillo unido es un sustituyente" : ""}.${rule ? ` (${rule})` : ""}`;
    const functionalCarbon=suffix?.atomIds.find(id=>(graph.atoms.find(atom=>atom.id===id)?.element??"C")==="C"
      && graph.bonds.some(([a,b,order])=>order===2 && (a===id&&suffix.atomIds.includes(b)&&graph.atoms.find(atom=>atom.id===b)?.element==="O"
        || b===id&&suffix.atomIds.includes(a)&&graph.atoms.find(atom=>atom.id===a)?.element==="O")));
    const ringDetail=ring && functionalCarbon!==undefined && !ring.atomIds.includes(functionalCarbon)
      && graph.bonds.some(([a,b])=>a===functionalCarbon&&ring.atomIds.includes(b)||b===functionalCarbon&&ring.atomIds.includes(a))
      ? derivation.evidence?.construction==="fused-naphthalene"
        ? (language==="en" ? " The carboxyl carbon is outside the ten-carbon fused naphthalene parent."
          : " El carbono carboxílico queda fuera del padre fusionado de naftaleno, formado por diez carbonos.")
        : (language==="en" ? ` The ring has ${ring.atomIds.length} atoms; the carbonyl carbon is outside it.`
          : ` El anillo tiene ${ring.atomIds.length} átomos; el carbono carbonílico está fuera de él.`) : "";
    const fusedRingControls=derivation.evidence?.construction==="fused-tricyclic-arene"
      ?derivation.components.filter(component=>component.id.startsWith("fused-ring:")||component.id==="fusion-bonds"||component.id==="fusion-atoms")
      :[];
    const genericCount=!ring && !derivation.evidence && derivation.principalGroup!=="none"
      && !(derivation.principalGroup==="amide" && roots.some(root=>root.locant==="N"));
    const mappedCount=Boolean(derivation.evidence && !fusedTricyclicParent && !parentReason
      && parent.explanationFacts?.parentChainCarbonCount);
    addStage({ title: language === "en" ? "Parent structure" : "Estructura principal", explanation:explanation+ringDetail,semanticRole:"parent",
      parentFacts:genericCount||mappedCount?{chainCount:true}:undefined,
      components: [parent, ...fusedRingControls, ...(carbohydrate && byId.get("sugar-ring") ? [byId.get("sugar-ring")!] : [])] });
  }
  const heteroatomSubstituents=roots.filter(component=>component.locant==="N"||component.attachmentScope==="amide-nitrogen");
  const numberComponents = [parent, byId.get("aryl"), ...derivation.components.filter(component => component.id.startsWith("sugar-chain")),...heteroatomSubstituents]
    .filter((component): component is NameComponent => Boolean(component && component.numbering.length));
  const aromaticEvidence=derivation.evidence && ["retained-aromatic", "aromatic-ester", "functional-monocycle", "polysubstituted-benzene-prefixes"].includes(derivation.evidence.construction)
    ? derivation.evidence : undefined;
  const writtenPositions=[...new Set(parent?.writtenLocants?.map(item=>item.locant)??[])].sort((a,b)=>a-b);
  const multifunctional=derivation.evidence && ["polycarboxylic-acid","multifunctional-alcohol"].includes(derivation.evidence.construction) ? derivation.evidence : undefined;
  const orientation=multifunctional?.numbering;
  const decisiveOrientation=orientation && orientation.comparison<0
    ? orientation.selected.findIndex((values,i)=>JSON.stringify(values)!==JSON.stringify(orientation.reflected[i])) : -1;
  const parentContainsRing=Boolean(parent&&(graph.rings??[]).some(candidate=>candidate.atomIds.length>=3
    &&candidate.atomIds.every(id=>parent.atomIds.includes(id))));
    const numberExplanation=derivation.evidence?.construction==="fused-naphthalene"
      ? language==="en" ? "The fused parent uses peripheral locants 1–8 and fusion locants 4a and 8a. Each control identifies the corresponding atom in the molecular graph."
        : "El padre fusionado usa los localizadores periféricos 1–8 y los localizadores 4a y 8a para los átomos de fusión. Cada control identifica el átomo correspondiente del grafo molecular."
      : derivation.evidence?.construction==="fused-tricyclic-arene"
        ? language==="en" ? `The retained ${derivation.components.find(component=>component.id==="parent")?.explanation.includes("linear")?"linear anthracene":"angular phenanthrene"} numbering covers peripheral positions 1–10 and fusion atoms ${derivation.components.find(component=>component.id==="parent")?.numbering.filter(([,locant])=>/[a-z]/i.test(String(locant))).sort(([,a],[,b])=>String(a).localeCompare(String(b),"en",{numeric:true})).map(([,locant])=>locant).join(", ")}.`
          : `La numeración tradicional del sistema ${derivation.components.find(component=>component.id==="parent")?.explanationEs?.includes("lineal")?"lineal de antraceno":"angular de fenantreno"} comprende las posiciones periféricas 1–10 y los átomos de fusión ${derivation.components.find(component=>component.id==="parent")?.numbering.filter(([,locant])=>/[a-z]/i.test(String(locant))).sort(([,a],[,b])=>String(a).localeCompare(String(b),"es",{numeric:true})).map(([,locant])=>locant).join(", ")}.`
      : multifunctional && orientation && decisiveOrientation>=0
        ? (language==="en"
          ? `The compared orientations give suffix locants ${orientation.selected[0].join(",")} and ${orientation.reflected[0].join(",")}. The first difference is in ${decisiveOrientation===1?"the set of prefix locants":"citation order"}: ${orientation.selected[decisiveOrientation].join(",")} precedes ${orientation.reflected[decisiveOrientation].join(",")}.`
          : `Las orientaciones comparadas dan los localizadores de sufijo ${orientation.selected[0].join(",")} y ${orientation.reflected[0].join(",")}. La primera diferencia aparece en ${decisiveOrientation===1?"el conjunto de localizadores de prefijos":"el orden de cita"}: ${orientation.selected[decisiveOrientation].join(",")} precede a ${orientation.reflected[decisiveOrientation].join(",")}.`)
      : multifunctional ? (language==="en" ? "Compare suffix locants first, then all prefix locants, then positions in citation order." : "Se comparan primero los localizadores del sufijo, después los de todos los prefijos y finalmente los de cada prefijo en orden de cita.") + (multifunctional.numbering.comparison===0 ? (language==="en" ? " The drawing shows one of the tied numberings." : " El dibujo muestra una de las numeraciones empatadas.") : "") : derivation.evidence?.construction==="polysubstituted-benzene-prefixes"
    ? language==="en" ? `Benzene has no suffix-bearing group. Compare the admissible starting positions and directions by the complete set of substituent locants, then by prefix locants in citation order. The written locants are ${writtenPositions.join(", ")}.`
      : `El benceno no tiene un grupo expresado mediante sufijo. Se comparan los puntos de inicio y sentidos admisibles por el conjunto completo de localizadores y luego por los de cada prefijo en orden de cita. Los localizadores escritos son ${writtenPositions.join(", ")}.`
    : aromaticEvidence&&parentContainsRing
    ? language==="en" ? `Ring C1 bears the characteristic group${writtenPositions.length?`; the written substituent positions are ${writtenPositions.join(", ")}`:""}. ${aromaticEvidence.numbering.comparison===0?"Equivalent orientations remain; only unambiguous atom locants are shown.":"The supported locants determine the displayed orientation."}`
      : `C1 del anillo lleva el grupo característico${writtenPositions.length?`; las posiciones escritas de los sustituyentes son ${writtenPositions.join(", ")}`:""}. ${aromaticEvidence.numbering.comparison===0?"Hay orientaciones equivalentes; solo se muestran los localizadores inequívocos por átomo.":"Los localizadores respaldados determinan la orientación mostrada."}`
    : aromaticEvidence&&!parentContainsRing
      ? language==="en" ? "The parent chain, each aromatic ring, and each nested substituent use separate numbering scopes."
        : "La cadena principal, cada anillo aromático y cada sustituyente anidado usan sistemas de numeración separados."
    : derivation.evidence?.construction === "acyclic-aryl-amine"
      ? language === "en" ? `The amine fixes parent C1. Carbon substituents occur at ${writtenPositions.filter(p=>p!==1).map(p=>"C"+p).join(", ") || "C1"}. Ring locants start again at the attachment carbon.`
        : `La amina fija C1 de la estructura principal. Los sustituyentes sobre carbono se sitúan en ${writtenPositions.filter(p=>p!==1).map(p=>"C"+p).join(", ") || "C1"}. Los localizadores del anillo se cuentan desde su carbono de unión.`
      : language === "en" ? roots.length || descendants.length
      ? "Parent, ring, and nested-substituent locants belong to their own numbering systems."
      : "Locants follow the numbering of the selected parent structure."
      : roots.length || descendants.length ? "La estructura principal, el anillo y los sustituyentes anidados conservan numeraciones independientes."
        : "Los localizadores siguen la numeración de la estructura principal.";
  const parentNumbering=new Map<number,number>((parent?.numbering??[]).flatMap(([atomId,locant])=>
    typeof locant==="number"?[[atomId,locant] as [number,number]]:[]));
  const parentCarbonLocants=[...new Set((parent?.numbering??[]).filter(([atomId,locant])=>typeof locant==="number"
    && (graph.atoms.find(atom=>atom.id===atomId)?.element??"C")==="C").map(([,locant])=>locant as number))].sort((a,b)=>a-b);
  const parentRing=Boolean(parent&&(graph.rings??[]).some(candidate=>candidate.atomIds.length>=3
    && candidate.atomIds.every(id=>parent.atomIds.includes(id))));
  const concreteNumbering:string[]=[];
  if(derivation.evidence?.construction==="fused-naphthalene") concreteNumbering.push(language==="en"
    ? "The fixed fused-parent numbering includes peripheral atoms 1–8 and bridgehead atoms 4a and 8a."
    : "La numeración fija del padre fusionado incluye los átomos periféricos 1–8 y los átomos de fusión 4a y 8a.");
  else if(derivation.evidence?.construction==="fused-tricyclic-arene") concreteNumbering.push(language==="en"
    ? `The retained tricyclic numbering covers positions 1–10 and fusion atoms ${parent?.numbering.filter(([,locant])=>/[a-z]/i.test(String(locant))).sort(([,a],[,b])=>String(a).localeCompare(String(b),"en",{numeric:true})).map(([,locant])=>locant).join(", ")}.`
    : `La numeración tricíclica tradicional comprende las posiciones 1–10 y los átomos de fusión ${parent?.numbering.filter(([,locant])=>/[a-z]/i.test(String(locant))).sort(([,a],[,b])=>String(a).localeCompare(String(b),"es",{numeric:true})).map(([,locant])=>locant).join(", ")}.`);
  else if(parentCarbonLocants.length>1)concreteNumbering.push(parentRing
    ?language==="en"?`The parent ring is numbered C${parentCarbonLocants[0]}–C${parentCarbonLocants.at(-1)}.`:`El anillo principal se numera de C${parentCarbonLocants[0]} a C${parentCarbonLocants.at(-1)}.`
    :language==="en"?`The parent chain is numbered C${parentCarbonLocants[0]}–C${parentCarbonLocants.at(-1)}.`:`La cadena principal se numera de C${parentCarbonLocants[0]} a C${parentCarbonLocants.at(-1)}.`);
  for(const component of roots) {
    const displayComponent=displayById.get(component.id) ?? component;
    const body=localizedCitationName(peerNameForOrder(displayComponent,derivation).cited,language);
    const locants=[...new Set(component.numbering.flatMap(([atomId,locant])=>parentNumbering.has(atomId)&&typeof locant==="number"?[locant]:[]))];
    if(locants.length)concreteNumbering.push(language==="en"
      ?`“${body}” is attached at parent ${locants.map(locant=>`C${locant}`).join(" and ")}.`
      :`«${body}» se une en ${locants.map(locant=>`C${locant}`).join(" y ")} de la estructura principal.`);
    else if(component.locant==="N"||component.attachmentScope==="amide-nitrogen") {
      const nLocant=/^(N(?:,N)*)-/.exec(component.text)?.[1]??"N";
      const nitrogen=derivation.principalGroup==="amide"?language==="en"?"amide nitrogen":"nitrógeno amídico"
        :derivation.principalGroup==="amine"?language==="en"?"amine nitrogen":"nitrógeno de la amina"
        :language==="en"?"heteroatom":"heteroátomo";
      concreteNumbering.push(language==="en"?`The ${nLocant} locant places “${body}” on the ${nitrogen}.`
        :`El localizador ${nLocant} sitúa «${body}» en el ${nitrogen}.`);
    }
  }
  const detailedNumberExplanation=concreteNumbering.length
    ? ["polycarboxylic-acid","multifunctional-alcohol","polysubstituted-benzene-prefixes"].includes(derivation.evidence?.construction??"")
      || Boolean(aromaticEvidence) || derivation.evidence?.construction==="acyclic-aryl-amine"
      ? [...new Set([numberExplanation,...concreteNumbering])].join(" ") : concreteNumbering.join(" ")
    : numberExplanation;
  const nestedNumberDetails=aromaticAminoalcoholSubstituent?roots.flatMap(root=>{
    const children=derivation.components.filter(component=>component.parentId===root.id&&component.locant!==undefined);
    if(!children.length)return [];
    const rootLocant=root.numbering.flatMap(([atomId,locant])=>parentNumbering.has(atomId)&&typeof locant==="number"?[locant]:[])[0];
    const chain=derivation.components.find(component=>component.parentId===root.id&&component.atomIds.length>=1
      &&component.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
    const chainName=chain&&chain.atomIds.length>=2?localizedCitationName(chain.text,language)
      :localizedCitationName(root.text.replace(/^(?:[\d,]+-)/,"").replace(/^\((.*)\)$/,"$1"),language);
    const assignments=children.map(component=>{
      const locant=component.locant;
      const hasO=component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O");
      const nitrogen=component.atomIds.find(id=>graph.atoms.find(atom=>atom.id===id)?.element==="N");
      const nAlkyl=nitrogen===undefined?undefined:derivation.components.find(child=>child.parentId===component.id
        &&child.atomIds.length>0&&child.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C")
        &&child.atomIds.some(carbon=>graph.bonds.some(([a,b,order])=>order===1&&(a===nitrogen&&b===carbon||b===nitrogen&&a===carbon))));
      const term=hasO?(language==="en"?"hydroxyl":"hidroxilo")
        :nitrogen?(nAlkyl?`${language==="en"?"":"grupo "}${localizedCitationName(nAlkyl.text,language)}amino${language==="en"?" group":""}`
          :language==="en"?"amino group":"grupo amino")
          :localizedCitationName(component.text.replace(/^\d+-/ ,""),language);
      return language==="en"?`C${locant} bears the ${term}`:`C${locant} lleva el ${term}`;
    });
    const desc=language==="en"?`Within the ${chainName} substituent at parent C${rootLocant??"?"}, ${assignments.join(" and ")}.`
      :`Dentro del sustituyente ${chainName} unido en C${rootLocant??"?"} de la estructura principal, ${assignments.join(" y ")}.`;
    return [desc];
  }):[];
  const numbering=multifunctional?.numbering;
  const sameLocants=(a:readonly number[],b:readonly number[])=>a.length===b.length&&a.every((value,index)=>value===b[index]);
  const selected=numbering?.selected, reflected=numbering?.reflected;
  const selectedCitation=selected?.slice(2).flat(), reflectedCitation=reflected?.slice(2).flat();
  const firstDifference=selectedCitation?.findIndex((value,index)=>value!==reflectedCitation?.[index]);
  const citationComparison=input.profile==="blue-book-2013" && numbering?.priorities.join(",")==="suffix,prefix-set,citation" && selected && reflected
    && selected.length===reflected.length && selected.length>2 && sameLocants(selected[0],reflected[0])
    && sameLocants(selected[1],reflected[1]) && selectedCitation && reflectedCitation
    && selected.slice(2).every((value,index)=>value.length===reflected[index+2].length)
    && selectedCitation.length===reflectedCitation.length && firstDifference!==undefined && firstDifference>=0
    && selectedCitation[firstDifference]<reflectedCitation[firstDifference];
  const comparisonDetail=citationComparison && selected && reflected ? (language==="en"
    ? `Both directions give suffix locants ${selected[0].join(", ")} and prefix locants ${selected[1].join(", ")}. In citation order, the selected locants are ${selected.slice(2).map(v=>v.join(", ")).join("; ")}, compared with ${reflected.slice(2).map(v=>v.join(", ")).join("; ")} in the opposite direction. The first difference decides the orientation (IUPAC P-14.4(g)).`
    : `Ambos sentidos dan los localizadores ${selected[0].join(", ")} al sufijo y ${selected[1].join(", ")} a los prefijos. En orden de cita, los localizadores seleccionados son ${selected.slice(2).map(v=>v.join(", ")).join("; ")}, frente a ${reflected.slice(2).map(v=>v.join(", ")).join("; ")} en el sentido opuesto. La primera diferencia decide la orientación (IUPAC P-14.4(g)).`) : "";
  // The citation comparison already states the tied criteria and decisive
  // difference. Parent attachment belongs to the substituent stage.
  const finalNumberExplanation=citationComparison
    ? [comparisonDetail,...concreteNumbering.slice(1),...nestedNumberDetails].filter(Boolean).join(" ")
    : [detailedNumberExplanation,comparisonDetail,...nestedNumberDetails].filter(Boolean).join(" ");
  if (numberComponents.length) addStage({ title: language === "en" ? "Numbering" : "Numeración",semanticRole:"numbering",
    explanation:finalNumberExplanation, components: numberComponents });
  const unsaturations=derivation.components.filter(component=>component.role==="unsaturation");
  if(unsaturations.length)addStage({title:language==="en"?"Unsaturation":"Insaturaciones",
    explanation:unsaturations.map(c=>language==="es"?c.explanationEs??c.explanation:c.explanation).join(" "),components:unsaturations});
  const assigned = new Set([parent?.id, suffix?.id, ...numberComponents.map(component => component.id),
    ...roots.map(component => component.id), ...descendants.map(component => component.id),
    ...(carbohydrate && byId.get("sugar-ring") ? ["sugar-ring"] : [])]);
  const facets = carbohydrate ? derivation.components.filter(component => !assigned.has(component.id)
    && component.id !== "parent") : [];
  const substituents = [...roots, ...descendants, ...facets].filter((component, index, all) => all.findIndex(item => item.id === component.id) === index);
  if (substituents.length) {
    if(aromaticAminoalcoholSubstituent){
      const explanations=roots.map(root=>{
        const children=derivation.components.filter(component=>component.parentId===root.id);
        const core=children.find(component=>component.atomIds.length>=1
          &&component.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
        const chain=core?.text??(language==="en"?"carbon chain":"cadena carbonada");
        const locant=root.numbering.flatMap(([atomId,locant])=>parentNumbering.has(atomId)&&typeof locant==="number"?[locant]:[])[0];
        const hydroxy=children.find(component=>component.locant!==undefined
          &&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O"));
        const amino=children.find(component=>component.locant!==undefined
          &&component.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element==="N"));
        const amineAlkyl=amino&&derivation.components.find(component=>component.parentId===amino.id&&component.role==="prefix"
          &&component.atomIds.length>0&&component.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C")
          &&component.atomIds.some(carbon=>[...new Set(amino.atomIds)].some(n=>graph.atoms.find(atom=>atom.id===n)?.element==="N"
            &&graph.bonds.some(([a,b,order])=>order===1&&(a===n&&b===carbon||b===n&&a===carbon)))));
        const amineAtoms=new Set(amino?.atomIds??[]);
        const nAlkyl=Boolean(amineAlkyl&&[...amineAtoms].some(n=>graph.atoms.find(atom=>atom.id===n)?.element==="N"
          &&amineAlkyl.atomIds.some(carbon=>graph.bonds.some(([a,b,order])=>order===1&&(a===n&&b===carbon||b===n&&a===carbon)))));
        const hydroxyPart=hydroxy?(language==="en"?`–OH at C${hydroxy.locant}`:`–OH en C${hydroxy.locant}`):undefined;
        const amineName=nAlkyl?`${localizedCitationName(amineAlkyl!.text,language)}amino`:language==="en"?"amino":"amino";
        const aminoPart=amino?(language==="en"?`${amineName} at C${amino.locant}`:`${amineName} en C${amino.locant}`):undefined;
        const parts=[hydroxyPart,aminoPart].filter((value):value is string=>Boolean(value));
        const nitrogenDetail=nAlkyl?(language==="en"?` The amino nitrogen is bonded to the ${localizedCitationName(amineAlkyl!.text,language)} group.`:` El nitrógeno del grupo amino está unido al grupo ${localizedCitationName(amineAlkyl!.text,language)}.`):"";
        if(!amino){
          const rootName=localizedCitationName(root.text.replace(/^(?:[\d,]+-)/,"").replace(/^\((.*)\)$/,"$1"),language);
          return language==="en"?`At parent C${locant??"?"}, ${rootName} is a ${core?.atomIds.length??""}-carbon substituent with –OH at its C1.`
            :`En C${locant??"?"} de la estructura principal, ${rootName} es un sustituyente de ${core?.atomIds.length??""} carbono con –OH en su C1.`;
        }
        return language==="en"
          ?`At parent C${locant??"?"}, the ${core?.atomIds.length??""}-carbon ${localizedCitationName(chain,language)} substituent bears ${parts.join(" and ")}.${nitrogenDetail}`
          :`En C${locant??"?"} de la estructura principal, el sustituyente ${localizedCitationName(chain,language)} de ${core?.atomIds.length??""} carbonos lleva ${parts.join(" y ")}.${nitrogenDetail}`;
      });
      addStage({title:language==="en"?"Substituents and locants":"Sustituyentes y localizadores",semanticRole:"substituent-composition",
        explanation:explanations.join(" "),components:substituents});
    } else {
    // Root explanations summarize nested details for substituted alkanamides;
    // child controls remain available for selecting those exact regions.
    const sourceComponents=derivation.evidence?.construction==="substituted-alkanamide" ? roots : substituents;
    const scopeOf = (component:NameComponent) => {
      let current=component, depth=0;
      const seen=new Set<string>();
      while(current.parentId && current.parentId!==parent?.id && !seen.has(current.id)) {
        seen.add(current.id);
        const owner=byId.get(current.parentId);
        if(!owner)break;
        current=owner; depth++;
      }
      return {root:current.id,depth};
    };
    const scopeOrder=new Map<string,number>();
    for(const component of sourceComponents) {
      const {root}=scopeOf(component);
      if(!scopeOrder.has(root))scopeOrder.set(root,scopeOrder.size);
    }
    // A named occurrence inside its multiplicative prefix is not a further
    // compositional level. Keep occurrence grouping intact in that case.
    const hasNested=sourceComponents.some(component=>scopeOf(component).depth>0
      && (component.role==="prefix" || byId.get(component.parentId ?? "")?.role!=="prefix"));
    const summaryComponents=hasNested ? [...sourceComponents].sort((a,b) => {
      const left=scopeOf(a),right=scopeOf(b);
      return Number(left.depth>0)-Number(right.depth>0)
        || scopeOrder.get(left.root)!-scopeOrder.get(right.root)! || right.depth-left.depth;
    }) : sourceComponents;
    const descriptions=summaryComponents.map(component=>{
      const specific = (parent?substituentAttachmentExplanation(component,parent,derivation.components,graph,language):undefined)
        ?? localizedComponentExplanation(displayById.get(component.id) ?? component, language);
      if (specific) return specific;
      const label=`«${componentLabel(component, language, derivation)}»`;
      const parentAtoms=new Set(parent?.atomIds??[]);
      const positions=[...new Set(component.numbering.flatMap(([id,locant])=>parentAtoms.has(id)&&typeof locant==="number"?[locant]:[]))];
      const attachmentCount=component.bondIds.filter(([a,b])=>parentAtoms.has(a)!==parentAtoms.has(b)).length;
      if(component.attachmentScope==="amide-nitrogen") {
        const count=component.equivalenceGroup ? derivation.components.filter(c=>c.equivalenceGroup===component.equivalenceGroup).length : 1;
        return language==="en" ? `${label}: ${count===1?"one branch":`${count} separate branches`} attached to the amide nitrogen${count===2?"; di- counts both, not a single longer chain":""}.`
          : `${label}: ${count===1?"una rama unida":`${count} ramas separadas unidas`} al nitrógeno amídico${count===2?"; di- cuenta ambas, no una cadena más larga":""}.`;
      }
      if(derivation.principalGroup==="ester" && component.parentId===suffix?.id)
        return language==="en" ? `${label} is the alcohol-derived group attached to the ester oxygen.`
          : `${label} es el grupo derivado del alcohol unido al oxígeno del éster.`;
      const nestedParent = component.parentId ? byId.get(component.parentId) : undefined;
      if (nestedParent && nestedParent.id !== parent?.id && typeof component.locant === "number") {
        const parentLabel = componentLabel(nestedParent, language, derivation);
        return language === "en"
          ? `${label} is a nested ${component.role === "prefix" ? "prefix" : "substituent"} within «${parentLabel}» at internal position ${component.locant}; this locant belongs to the nested numbering scope.`
          : `${label} es un ${component.role === "prefix" ? "prefijo" : "sustituyente"} anidado en «${parentLabel}» en la posición interna ${component.locant}; este localizador pertenece a su propio sistema de numeración.`;
      }
      if (component.locant === "N" && component.role === "substituent")
        return language === "en" ? `${label} attaches through the ${derivation.principalGroup === "amide" ? "amide" : derivation.principalGroup === "amine" ? "amine" : "principal group"} nitrogen and is introduced by N-.`
          : `${label} se une mediante el nitrógeno ${derivation.principalGroup === "amide" ? "de la amida" : derivation.principalGroup === "amine" ? "de la amina" : "del grupo principal"} y se introduce con N-.`;
      const locants=positions.join(", ");
      if(positions.length>1 && attachmentCount===positions.length)return language==="en" ? `${label} represents ${positions.length} groups at parent positions ${locants}; the multiplier counts separate attachments.`
        : `${label} representa ${positions.length} grupos en las posiciones ${locants} de la estructura principal; el multiplicador cuenta uniones separadas.`;
      return language==="en" ? `${label} is cited at ${positions.length?`parent position ${locants}`:"the parent structure"}.`
        : `${label} se cita como sustituyente unido a ${positions.length?`la posición ${locants} de la estructura principal`:"la estructura principal"}.`;
    });
    const componentsToExplain=summaryComponents;
    const paragraphs:{explanation:string;components:NameComponent[]}[]=[];
    const groupedOccurrences=new Set<string>();
    descriptions.forEach((description,index)=>{
      const component=componentsToExplain[index];
      if(groupedOccurrences.has(component.id)) return;
      const prefix=component.parentId ? byId.get(component.parentId) : undefined;
      const siblings=prefix?.role==="prefix" && prefix.parentId===parent?.id
        ? componentsToExplain.filter(item=>item.role==="substituent" && item.parentId===prefix.id) : [];
      const parentIds=new Set(parent?.atomIds??[]);
      const independent=siblings.length>1 && siblings.every(item=>
        item.text===component.text && typeof item.locant==="number"
        && item.bondIds.filter(([a,b])=>parentIds.has(a)!==parentIds.has(b)).length===1
        && item.numbering.some(([id,locant])=>parentIds.has(id)&&locant===item.locant))
        && new Set(siblings.map(item=>item.locant)).size===siblings.length
        && siblings.every((item,i)=>siblings.every((other,j)=>i===j||item.atomIds.every(id=>!other.atomIds.includes(id))));
      if(independent && prefix) {
        siblings.forEach(item=>groupedOccurrences.add(item.id));
        groupedOccurrences.add(prefix.id);
        const positions=siblings.map(item=>item.locant as number).sort((a,b)=>a-b).join(", ");
        const label=localizedCitationName(component.text,language);
        const prefixText=localizedCitationName(prefix.text,language);
        paragraphs.push({explanation:language==="en"
          ? `${siblings.length} separate ${label} groups attach directly to the parent at positions ${positions}. The multiplier in “${prefixText}” counts these distinct groups.`
          : `${siblings.length} grupos ${label} separados se unen directamente a la estructura principal en las posiciones ${positions}. El multiplicador de «${prefixText}» cuenta estos grupos distintos.`,
          components:[...siblings,prefix]});
        return;
      }
      const last=paragraphs.length-1;
      const rootLevel=scopeOf(component).depth===0;
      const canGroup=last>=0 && (!hasNested
        ? paragraphs[last].explanation.length+description.length+1<240
        : rootLevel ? paragraphs[last].components.every(item=>scopeOf(item).depth===0)
          : paragraphs[last].components.every(item=>scopeOf(item).depth>0 && scopeOf(item).root===scopeOf(component).root
            && (item.parentId===component.parentId || item.parentId===component.id)
            && !(item.parentId===component.parentId && typeof item.locant==="number"
              && typeof component.locant==="number" && item.locant!==component.locant)));
      if(canGroup){
        paragraphs[last].explanation+=` ${description}`;paragraphs[last].components.push(componentsToExplain[index]);
      } else paragraphs.push({explanation:description,components:[componentsToExplain[index]]});
    });
    // Keep the internal pieces of a single oxygen-linked aromatic branch in
    // one conceptual step. Their existing individual controls remain intact.
    if(derivation.evidence?.construction==="acyclic-aryl-amine" && parent) {
      const parentAtoms=new Set(parent.atomIds);
      const branchRoot=(item:NameComponent):NameComponent|undefined=>{
        let current:NameComponent|undefined=item;
        const visited=new Set<string>();
        while(current?.parentId && current.parentId!==parent.id && !visited.has(current.id)){
          visited.add(current.id); current=byId.get(current.parentId);
        }
        return current?.parentId===parent.id ? current : undefined;
      };
      for(let i=1;i<paragraphs.length-1;i++){
        const left=paragraphs[i],right=paragraphs[i+1];
        const root=left.components.length && branchRoot(left.components[0]);
        const oxygenLinked=root && root.atomIds.some(id=>graph.atoms.some(atom=>atom.id===id&&atom.element==="O")
          && graph.bonds.some(([a,b,order])=>order===1 && (a===id&&parentAtoms.has(b)||b===id&&parentAtoms.has(a))));
        const aromatic=root && (graph.rings??[]).some(ring=>ring.kind==="aromatic"&&ring.atomIds.every(id=>root.atomIds.includes(id)));
        if(root&&oxygenLinked&&aromatic && [...left.components,...right.components].every(c=>c.id!==root.id&&branchRoot(c)?.id===root.id)){
          const rootText=displayById.get(root.id)?.text ?? derivation.name.slice(root.start,root.end);
          left.explanation+=language==="en"
            ? ` ${right.explanation} These internal pieces form the single substituent “${rootText}”; its parent-chain locant is distinct from the ring locants.`
            : ` ${right.explanation} Estas partes internas forman el único sustituyente «${rootText}»; su localizador en la cadena principal es distinto de los localizadores del anillo.`;
          left.components.push(...right.components); paragraphs.splice(i+1,1); i--;
        }
      }
    }
    const compositionTitle=(components:NameComponent[])=>{
      const ancestors=(component:NameComponent)=>{
        const result:NameComponent[]=[];let current:NameComponent|undefined=component;const visited=new Set<string>();
        while(current && current.id!==parent?.id && !visited.has(current.id)){
          visited.add(current.id);result.push(current);current=current.parentId?byId.get(current.parentId):undefined;
        }
        return result;
      };
      const paths=components.map(ancestors);
      const owner=paths[0]?.find(item=>paths.every(path=>path.some(candidate=>candidate.id===item.id)));
      if(!owner)return language==="en"?"Composition of complex substituents":"Composición de sustituyentes complejos";
      const atoms=new Set(owner.atomIds);
      const aromatic=(graph.rings??[]).some(ring=>ring.kind==="aromatic" && ring.atomIds.every(id=>atoms.has(id)));
      const elements=owner.atomIds.map(id=>graph.atoms.find(atom=>atom.id===id)?.element);
      const boundary=owner.bondIds.filter(([a,b])=>atoms.has(a)!==atoms.has(b));
      const attachmentElements=boundary.map(([a,b])=>graph.atoms.find(atom=>atom.id===(atoms.has(a)?a:b))?.element);
      if(aromatic)return language==="en"?"Build the aromatic substituent":"Construcción del sustituyente aromático";
      if(attachmentElements.includes("N"))return language==="en"?"Build the amino substituent":"Construcción del sustituyente amino";
      if(attachmentElements.includes("O") && elements.includes("C"))return language==="en"?"Build the alkoxy substituent":"Construcción del sustituyente alcoxi";
      if(attachmentElements.includes("C"))return language==="en"?"Build the substituent chain":"Construcción de la cadena del sustituyente";
      return language==="en"?"Nested substituent composition":"Composición del sustituyente anidado";
    };
    paragraphs.forEach((paragraph,index)=>addStage({
      title:index===0?(language==="en"?"Substituents and locants":"Sustituyentes y localizadores")
        :paragraph.components.some(component=>groupedOccurrences.has(component.id))
          ?(language==="en"?"Separate substituents":"Sustituyentes independientes")
          :compositionTitle(paragraph.components),
      explanation:paragraph.explanation,
      semanticRole:"substituent-composition",
      components:index===0&&derivation.evidence?.construction==="substituted-alkanamide"?substituents:paragraph.components}));
    }
  }
  // The names and graph-linked attachment points are explained with the
  // substituents themselves; a second punctuation recap repeated that content.
  // Compare siblings attached to the same parent/ring. A nested group is not
  // another independent substituent unless another sibling requires ordering.
  const alphabeticalPeers = ["fused-naphthalene","fused-tricyclic-arene"].includes(derivation.evidence?.construction??"")
    ? [...new Map([...roots,...descendants].filter(component=>component.role==="prefix"&&component.parentId==="parent")
      .map(component=>[component.id,component])).values()]
    : [...roots, ...descendants].filter(component =>
      component.role === "substituent" || component.role === "prefix");
  const peerCounts = new Map<string, number>();
  for (const component of alphabeticalPeers) {
    const parentId = component.parentId ?? "parent";
    peerCounts.set(parentId, (peerCounts.get(parentId) ?? 0) + 1);
  }
  // Directly parsed names supply their own citation terms. Borrowing this
  // narrative from a generator analysis can leave historical synonyms (e.g.
  // methylvinyl) in an active methylethenyl proof after localization.
  const directPeers=alphabeticalPeers.filter(component=>component.parentId==="parent"
    && (derivation.evidence || component.language===language)).sort((a,b)=>a.start-b.start);
  // Reconcile the actual spelling in the active language first.  Its spans
  // establish the order; each translated component must map uniquely to the
  // same atoms and bonds as a component in the original derivation.
  const activeCitationName=input.activeName??presentValidatedSystematicName(derivation,language).name;
  const citationDerivation=activeCitationName===derivation.name?derivation:reconcileSystematicName(graph,activeCitationName);
  const citationPeers=citationDerivation?.components.filter(component=>component.parentId==="parent"
    &&(component.role==="substituent"||component.role==="prefix")).sort((a,b)=>a.start-b.start)??[];
  const edgeSet=(component:NameComponent)=>new Set(component.bondIds.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`));
  const mappedPeers=citationPeers.map(component=>{
    const edges=edgeSet(component),matches=directPeers.filter(source=>{
      const sourceEdges=edgeSet(source);
      return source.role===component.role&&source.atomIds.length===component.atomIds.length
        &&component.atomIds.every(id=>source.atomIds.includes(id))&&edges.size===sourceEdges.size
        &&[...edges].every(edge=>sourceEdges.has(edge));
    });
    return {component,source:matches.length===1?matches[0]:undefined,...peerNameForOrder(component,citationDerivation!)};
  });
  const sourceLanguage=citationDerivation?.evidence?.language??citationPeers[0]?.language;
  const exactPeers=mappedPeers.length>1&&mappedPeers.length===directPeers.length&&sourceLanguage===language
    &&new Set(mappedPeers.map(peer=>peer.source?.id)).size===mappedPeers.length
    &&mappedPeers.every(({component,source,comparisonName},index)=>Boolean(source)&&Boolean(comparisonName)
      &&activeCitationName.slice(component.start,component.end)===component.text
      &&component.atomIds.every(id=>graph.atoms.some(atom=>atom.id===id))
      &&component.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x))
      &&(!index||mappedPeers[index-1]!.comparisonName.localeCompare(comparisonName,language)<0));
  const alphabeticalOrder=exactPeers?describeAlphabeticalOrder(mappedPeers.map(({component,cited,name,multiplier,comparisonName})=>({
    sourceName:component.text,name,comparisonName,locants:component.numbering.flatMap(([,n])=>typeof n==="number"?[n]:[]),
    citedPrefix:cited,multiplier,complex:/[()[\]{}-]/.test(name),
  })),language):undefined;
  if (alphabeticalOrder && [...peerCounts.values()].some(count => count > 1))
    addStage({ title: language === "en" ? "Alphabetical order" : "Orden alfabético",
      explanation: language==="es"?`Se comparan los nombres completos de los sustituyentes. ${alphabeticalOrder.paragraphs.at(-1)??""}`
        :alphabeticalOrder.paragraphs.join(" "), components: mappedPeers.map(peer=>peer.source!), alphabeticalOrder });
  if (stereoComponents.length || getPotentialTetrahedralStereoCenterIds(graph).length)
    addStage({ title: language === "en" ? "Stereochemistry" : "Estereoquímica",
      explanation: language === "en" ? "CIP priorities and only specified configurations are shown."
        : "Se muestran las prioridades CIP y únicamente las configuraciones especificadas.",
      components: stereoComponents, semanticRole: "stereo" });
  const literalActiveName = (derivation.evidence?.language ?? parent?.language) === language
    && (input.activeName === undefined || input.activeName === derivation.name);
  const esterAlcohol=derivation.principalGroup==="ester" ? substituents.find(c=>c.parentId===suffix?.id) : undefined;
  const esterOrder=esterAlcohol && parent && derivation.name.slice(esterAlcohol.start,esterAlcohol.end)===esterAlcohol.text
    ? language==="es" && esterAlcohol.start>parent.start && derivation.name.slice(parent.end,esterAlcohol.start).includes(" de ")
      ? " La parte del ácido precede a «de» y al grupo derivado del alcohol."
      : language==="en" && esterAlcohol.start<parent.start
        ? " The alcohol-derived group is cited before the acid-derived parent."
        : "" : "";
  if (parent && literalActiveName) addStage({title:language==="en"?"Constructing the name":"Construcción del nombre",
    explanation:nestedAssemblyExplanation(derivation.name,parent,derivation.components,graph,language) ?? (language==="en" ? `Combine the locants and prefixes with the parent${suffix?" and its characteristic suffix":"; no principal suffix is used"} to obtain ${derivation.name}.`
      +esterOrder : `Se combinan los localizadores y prefijos con la estructura principal${suffix?" y su sufijo característico":"; no se utiliza sufijo principal"} para obtener ${derivation.name}.`+esterOrder),
    components:[]});
  const steps = stages.map((stage, index) => makeStep({ ...stage,
    components:stage.components.map(component=>displayById.get(component.id)??component),
    number: String(index + 1).padStart(2, "0"), derivation:input.displayDerivation??derivation, language, graph }));
  const citationTie=citationDerivation?.evidence?.numbering.citationTieBreak;
  const orderStage=steps.find(step=>step.semanticRole==="numbering");
  const cited=mappedPeers[0];
  if(input.profile==="blue-book-2013" && exactPeers && orderStage && citationTie && cited?.component.id===citationTie.componentId){
    const otherLanguage=language==="en"?"es":"en";
    const otherName=presentValidatedSystematicName(citationDerivation!,otherLanguage).name;
    const otherProof=reconcileSystematicName(graph,otherName);
    const otherComponent=otherProof?.components.find(component=>component.parentId==="parent"
      && component.atomIds.length===cited.component.atomIds.length && component.atomIds.every(id=>cited.component.atomIds.includes(id)));
    const otherTerm=otherComponent&&peerNameForOrder(otherComponent,otherProof!).name;
    if(otherTerm){
      const prefix=language==="en"?{en:cited.name,es:otherTerm}:{es:cited.name,en:otherTerm};
      const decision:PedagogicalDecision={
        id:"numbering.ring.prefix-citation",kind:"numbering-orientation",family:"numbering",rule:"P-14.4(g); P-14.3.5",
        evidenceSource:"reconciled benzene occurrence map and evaluated ring orientations",numberingScope:"parent",
        atomIds:[...new Set([...cited.component.atomIds,...cited.component.bondIds.flat()])],bondIds:cited.component.bondIds,
        locants:citationTie.selected,result:"criterion-decisive",nameFragments:[cited.component.text],dependsOn:[],verification:"verified",
        explanation:prefixCitationExplanation(prefix,citationTie.selected,citationTie.alternative),
        why:{en:"The compared orientations have the same complete set of prefix locants.",
          es:"Las orientaciones comparadas tienen el mismo conjunto completo de localizadores de prefijos."},
      };
      orderStage.numberingDecisions=[decision];
      (orderStage.decisionIds??=[]).push(decision.id);
      orderStage.explanation+=` ${decision.explanation[language]}`;
      orderStage.advancedExplanation=numberingDecisionRationale(orderStage.advancedExplanation,[decision],language);
    }
  }
  addTetrahedralStereoEvidence({ steps, graph, derivation, language, profile: input.profile, source: "FULL" });
  const construction=derivation.evidence?.construction;
  const hierarchical=construction==="acyclic-aryl-amine" || construction==="substituted-alkanamide"
    || construction==="aminoalkyl-benzenediol" || construction==="multifunctional-alcohol";
  if (hierarchical && input.structuralEvidence) {
    const composition=steps.find(step=>step.title===(language==="en"?"Composition of substituents":"Composición de sustituyentes"))
      ?? steps.find(step=>step.title===(language==="en"?"Substituents and locants":"Sustituyentes y localizadores"));
    if(composition) retainStructuralControls(composition,steps,input.structuralEvidence,language,graph,derivation);
  }
  const finalStep=steps.find(step=>step.title===(language==="en"?"Constructing the name":"Construcción del nombre"));
  if(finalStep){const target=unionTarget(finalStep.number,Object.values(safeValidatedTargets(graph,derivation)));
    if(target)finalStep.target={...target,locants:[]};}
  const acyloxy = byId.get("acyloxy");
  if (parent && suffix && acyloxy) addAcyloxyReasoning(steps, derivation, graph, language, parent, suffix, acyloxy);
  const amideFragments = buildNSubstitutedAmideFragments(steps, derivation, graph, language);
  const acidFragments = buildSubstitutedArylAcidFragments(steps, derivation, graph, language);
  const resultSteps = amideFragments ?? acidFragments ?? steps;
  const refinePresentation=()=>{const names=language==="es"?new Map([...derivation.components.map(c=>[c.id,localizedCitationName(c.text,"es")] as const),
      ...verifiedSpanishComponentNames(graph,derivation,presentValidatedSystematicName(derivation,"es").name)]):new Map<string,string>();
    refineAcceptancePresentation({steps:resultSteps,derivation,graph,language,names});
  };
  const mappedParent = parent && mappedParentLocants({parent,graph,name:derivation.name,profile:input.profile});
  if (mappedParent) {
    const owner = resultSteps.find(step => step.componentIds.includes(parent!.id)
      && [step.fragments,...step.fragments?.additionalFragments ?? []].some(fragment=>fragment?.kind==='numbering'));
    const numberedParentAtoms=(parent!.writtenLocants ?? []).map(w=>w.atomId);
    if (owner && owner.target && numberedParentAtoms.length>0
      && numberedParentAtoms.every(id=>owner.target!.atomIds.includes(id))) {
      owner.decisionIds = [...owner.decisionIds ?? [],mappedParent.id];
      // A verified citation comparison already names the written positions
      // and their parent scope.
      if (!citationComparison && !owner.explanation.includes(mappedParent.explanation[language]))
        owner.explanation = [owner.explanation,mappedParent.explanation[language]].filter(Boolean).join(' ');
      if(mappedParent.why?.[language]&&!owner.advancedExplanation?.includes(mappedParent.why[language]))
        owner.advancedExplanation=[owner.advancedExplanation,mappedParent.why[language]].filter(Boolean).join(' ');
    }
  }
  if (derivation.principalGroup === "amide" && suffix) {
    const atom = (id:number) => graph.atoms.find(a=>a.id===id);
    const amideCarbon = suffix.atomIds.find(id => (atom(id)?.element ?? "C") === "C" &&
      graph.bonds.some(([a,b,order]) => (order??1)===2 && (a===id && atom(b)?.element==="O" || b===id && atom(a)?.element==="O")) &&
      graph.bonds.some(([a,b,order]) => (order??1)===1 && (a===id && atom(b)?.element==="N" || b===id && atom(a)?.element==="N")));
    const step = resultSteps.find(s=>s.componentIds.includes(suffix.id));
    if (amideCarbon !== undefined && step) {
      const detail = language === "en"
        ? "The carbonyl carbon is directly bonded to nitrogen: that C(=O)–N connection identifies the amide. In this supported name the amide supplies the suffix; groups attached to its nitrogen are cited using N."
        : "El carbono del carbonilo está unido directamente a nitrógeno: esa conexión C(=O)–N identifica la amida. En este nombre la amida aporta el sufijo; los grupos unidos a su nitrógeno se indican con N.";
      step.advancedExplanation = [step.advancedExplanation,detail].filter(Boolean).join(" ");
    }
  }
  function attachCitation(multiplicity:PedagogicalDecision[]=[]){
    const step=resultSteps.find(s=>s.alphabeticalOrder===alphabeticalOrder);
    if(!step || !alphabeticalOrder || !citationDerivation || !parent || input.profile!=="blue-book-2013")return;
    const peers=mappedPeers.map(({component},index)=>{
      const children=citationDerivation.components.filter(c=>c.parentId===component.id&&c.role==="substituent");
      const group=alphabeticalOrder.groups[index]!;
      return {group,scope:component.parentId!,token:component.text,start:component.start,
        parentLocants:component.numbering.map(([,n])=>n),
        occurrences:group.multiplier?children:[component]};
    });
    // Translated IDs can contain different character offsets. Resolve each
    // A3.5.1 count against its own written component in the active name.
    const counts=multiplicity.filter(d=>d.kind==="functional-multiplicity").map(d=>{
      const owner=citationDerivation.components.find(c=>d.id==="component-multiplier."+c.id);
      return {...d,term:owner?.text};
    });
    const translatedCounts=citationDerivation===derivation?[]:citationDerivation.components.flatMap(c=>{
      if(counts.some(d=>d.term===c.text&&d.id==="component-multiplier."+c.id))return [];
      const repeated=repeatedAlkylBranchEvidence(c,citationDerivation,graph);
      return repeated?[{id:c.id,kind:"functional-multiplicity" as const,verification:"verified" as const,
        term:c.text,result:repeated.prefix,rule:"P-14.2.1",bondIds:repeated.bondIds}]:[];
    });
    return applyCitationOrder(step,peers,{graph,name:activeCitationName,scope:"parent",
      anchors:[...parent.atomIds,...suffix?.atomIds??[]],profile:input.profile,multiplicity:[...counts,...translatedCounts]},language,resultSteps);
  }
  const repeatedText = new Set(resultSteps.map(step=>step.explanation.trim()).filter(Boolean));
  for(const step of resultSteps) for(const fragment of [step.fragments,...step.fragments?.additionalFragments??[]]) {
    if(!fragment)continue;
    if(fragment.explanation && (repeatedText.has(fragment.explanation.trim())
      ||step.explanation.includes(fragment.explanation.trim()))) delete fragment.explanation;
    else if(fragment.explanation) repeatedText.add(fragment.explanation.trim());
  }
  const parentEvidence = parent && reconciledParentSelectionEvidence({ molecule: graph, parentAtomIds: parent.atomIds,
    derivationName: derivation.name, activeName: input.activeName, language });
  const parentStep = parent ? resultSteps.find(step => step.componentIds.includes(parent.id)) : undefined;
  if (parentStep && parentEvidence) parentStep.parentSelectionEvidence = parentEvidence;
  // Polycarboxylic-acid parent evidence already describes the mapped chain
  // length, root and saturation together with the terminal carboxyl carbons.
  if (parentStep && parent && parentEvidence && derivation.evidence?.construction !== "polycarboxylic-acid") {
    const skeleton=mappedParentSkeletonExplanation(graph,parent,derivation.status,Boolean(parentStep.parentFacts?.chainCount));
    if(skeleton)
      parentStep.explanation += " "+skeleton[language];
  }
  if(parentStep&&(parentStep.explanation.startsWith("The aromatic ring is the parent because")
    ||parentStep.explanation.startsWith("El anillo aromático es la estructura principal porque")))
    for(const fragment of [parentStep.fragments,...parentStep.fragments?.additionalFragments??[]])
      if(fragment)delete fragment.explanation;
  if (!input.activeName || input.activeName === derivation.name
    || input.activeName === presentValidatedSystematicName(derivation, language).name) {
    const activeName=input.activeName ?? derivation.name;
    const localizedNames=language==="es" ? verifiedSpanishComponentNames(graph,derivation,activeName) : undefined;
    const summary=mappedSinglePrefixSummary({derivation,graph,language,activeName,localizedNames});
    const root=derivation.components.find(component=>component.role==="substituent" && component.parentId==="parent");
    const summaryStep=root && resultSteps.find(step=>step.semanticRole==="substituent-composition" && step.componentIds.includes(root.id));
    // The root's composition decision already establishes its parent attachment.
    // The summary is useful only when that decision was not presented.
    const rootAttachmentPresented=root && summaryStep?.decisionIds?.includes(`substituent-composition:${root.id}`);
    if(summary && summaryStep && !rootAttachmentPresented && !summaryStep.explanation.includes(summary))
      summaryStep.explanation+=` ${summary}`;
    const semanticDerivation=input.activeName && input.activeName !== derivation.name
      ? reconcileSystematicName(graph,input.activeName) ?? derivation : derivation;
    const nested = nestedAromaticAttachmentDecisions(graph, semanticDerivation,
      language==="es" ? verifiedSpanishComponentNames(graph,semanticDerivation,input.activeName ?? semanticDerivation.name) : undefined);
    const hasRepeatedAlkylEvidence=semanticDerivation.components.some(component=>
      repeatedAlkylBranchEvidence(component,semanticDerivation,graph)!==null);
    if (nested.length||hasRepeatedAlkylEvidence||mappedParent) {
      if(!nested.length&&!mappedParent){
        const inventory=buildPedagogicalNameInventory(semanticDerivation,graph,input.activeName ?? derivation.name);
        const counts=repeatedAlkylMultiplicityDecisions(semanticDerivation,inventory,resultSteps,language,graph,input.profile);
        attachCitation(counts);
        refinePresentation();
        return {name:derivation.name,steps:resultSteps};
      }
      const inventory=buildPedagogicalNameInventory(semanticDerivation,graph,input.activeName ?? derivation.name);
      const decisions=presentedComponentDecisions(semanticDerivation,inventory,resultSteps,language,graph,input.profile);
      if(mappedParent){
        mappedParent.componentBindings=inventory.components.filter(c=>c.aspect==="locants"
          && c.numberingScope==="parent" && c.locants.every(n=>mappedParent.locants.includes(n))).map(nameComponentBinding);
        decisions.push(mappedParent);
      }
      for (const {componentId, decision} of nested) {
        const step = resultSteps.find(item => item.componentIds.includes(componentId));
        if (!step) continue;
        const child=semanticDerivation.components.find(component=>component.id===componentId);
        const owner=semanticDerivation.components.find(component=>component.id===child?.parentId);
        const map = owner ? [...owner.numbering, ...(owner.writtenLocants ?? []).map(w=>[w.atomId,w.locant] as [number,number])]
          .filter(([id,n],index,all)=>all.findIndex(([other,value])=>other===id&&value===n)===index) : [];
        decision.componentBindings=inventory.components.filter(c=>c.aspect==="locants"
          && c.numberingScope===decision.numberingScope && c.locants.every(n=>decision.locants.includes(n))).map(nameComponentBinding);
        const common = owner && mappedLocantDecision({source:decision,graph,numberingMap:map,
          scopeAtomIds:owner.atomIds,profile:input.profile});
        const presented=common ?? decision;
        if(common && !step.explanation.includes(common.explanation[language]))
          step.explanation = [step.explanation,common.explanation[language]].filter(Boolean).join(" ");
        else step.advancedExplanation = [step.advancedExplanation, decision.explanation[language]].filter(Boolean).join(" ");
        step.advancedExplanation = [step.advancedExplanation, language === "es"
          ? `El mapa estructural respalda la conexión ${decision.result} entre la estructura principal y la posición 1 del anillo.`
          : `The structural map supports the ${decision.result} connection between the parent and ring position 1.`].filter(Boolean).join(" ");
        (step.decisionIds ??= []).push(presented.id);
        if(common) {
          // The mapped decision reuses the source explanation, so both the
          // attachment and its mapped locant are presented by this step.
          step.decisionIds!.push(decision.id);
          decisions.push(decision);
        }
        decisions.push(presented);
      }
      const ensureConstructionStep = () => {
        const title=language==="en"?"Constructing the name":"Construcción del nombre";
        const existing=resultSteps.find(step=>step.title===title);
        if (existing) return existing;
        const number=String(resultSteps.length+1).padStart(2,"0");
        const step=makeStep({number,title,explanation:language==="en"
          ? "The verified component boundaries describe how the written name is organized."
          : "Los límites de los componentes verificados describen cómo se organiza el nombre escrito.",
          components:[],derivation,language,graph});
        const target=unionTarget(number,Object.values(safeValidatedTargets(graph,derivation)));
        if(target)step.target={...target,locants:[]};
        resultSteps.push(step);
        return step;
      };
      const sourceInventory=inventory;
      const assembly=scopedNameAssemblyDecision(semanticDerivation,sourceInventory,graph);
      if (assembly) {
        const step=ensureConstructionStep();
        step.advancedExplanation=[step.advancedExplanation,assembly.explanation[language]].filter(Boolean).join(" ");
        (step.decisionIds ??= []).push(assembly.id);
        decisions.push(assembly);
      }
      const completeAssembly=completeNameAssemblyDecision(semanticDerivation,inventory,graph,decisions,resultSteps);
      if(completeAssembly){
        const step=ensureConstructionStep();
        // The scoped explanation already describes the parent, branches and
        // nested positions. Retain the distinct whole-name conclusion once.
        const conclusion=completeAssembly.explanation[language];
        step.advancedExplanation=[step.advancedExplanation,conclusion].filter(Boolean).join(" ");
        (step.decisionIds??=[]).push(completeAssembly.id);
        decisions.push(completeAssembly);
      }
      const citation=attachCitation(decisions);
      if(citation)decisions.push(citation);
      const plan=resultSteps.map(step=>({id:step.number,title:{en:step.title,es:step.title},
        decisionIds:step.decisionIds??[],componentIds:step.componentIds}));
      const coverage = auditPedagogicalCoverage({name: input.activeName ?? derivation.name, chemicalStatus: "FULL", nameSource: "reconciled-active-name",
        inventory,profile: derivation.evidence?.construction ?? "substitutive", decisions, plan,
        steps: resultSteps.map(step => ({title:step.title,explanation:step.explanation,
          componentIds:step.componentIds,decisionIds:step.decisionIds??[]})),componentIds: derivation.components.map(c => c.id)});
      refinePresentation();
      return { name: derivation.name, steps: resultSteps, coverage, orderingDecisions: decisions };
    }
  }
  attachCitation();
  refinePresentation();
  return { name: derivation.name, steps: resultSteps };
}

type VerifiedSubstituentAttachment = NonNullable<DoubleBondNumberingScope["attachment"]> & {
  locant: number;
  internalNumbering?: ReadonlyMap<number, number>;
};

export function addDoubleBondEvidence(input: {
  steps: PriorityReasoningStep[]; graph: GeneratedMolecule; language: AppLanguage;
  profile?: "blue-book-2013" | "iupac-1979-legacy"; source: PriorityReasoningStep["source"];
  derivation?: ValidatedNameDerivation; numberedAtoms?: ReadonlyMap<number, number>; activeName?: string;
  parentUnsaturation?: readonly UnsaturationNameContribution[];
  substituentAttachments?: readonly VerifiedSubstituentAttachment[];
}): PedagogicalDecision[] {
  const {graph,steps,source,language,derivation} = input;
  if (input.profile !== "blue-book-2013") return [];
  const en = language === "en", name = input.activeName ?? derivation?.name ?? "";
  const components = derivation?.components ?? [];
  const parent = components.find(component => component.id === "parent");
  const parentMap = input.numberedAtoms ?? new Map(parent?.numbering);
  const nameReconciled = !derivation || name === derivation.name || name === presentValidatedSystematicName(derivation,language).name;
  const prefix = /^(?:ácido |acid )?\(((?:\d*[RSEZ])(?:,\d*[RSEZ])*)\)-/.exec(name);
  const tokens = prefix?.[1]?.split(",") ?? [];
  const label = (id: number, ligand: Parameters<typeof describeCipLigand>[2], lang: AppLanguage) =>
    describeCipLigand(graph,id,ligand,lang);
  const units = graph.bonds.flatMap(([first,second,order]) => {
    if (order !== 2) return [];
    const sameBond = (ids: readonly number[]) => ids.length === 2 && ids.includes(first) && ids.includes(second);
    const attachment = nameReconciled ? input.substituentAttachments?.find(item =>
      sameBond([item.parentAtomId,item.rootAtomId])) : undefined;
    const geometry = components.find(component => component.id.startsWith("geometry-") && sameBond(component.atomIds)
      && component.bondIds.some(sameBond));
    const owner = geometry && geometry.parentId !== "parent" ? components.find(c => c.id === geometry.parentId) : undefined;
    const map = owner ? new Map(owner.internalNumbering) : parentMap;
    const x = map.get(first), y = map.get(second);
    const positions = typeof x === "number" && typeof y === "number" && Number.isInteger(x) && Number.isInteger(y)
      && x > 0 && y > 0 && Math.abs(x-y) === 1 && [...map.values()].filter(n=>n===x || n===y).length === 2
      ? {first:x,second:y} : undefined;
    const numbered = !attachment && nameReconciled && positions && (!geometry || geometry.parentId === "parent" || owner)
      && (!owner || owner.atomIds.includes(first) && owner.atomIds.includes(second)) ? positions : undefined;
    const [a,b] = attachment ? [attachment.parentAtomId,attachment.rootAtomId]
      : numbered && numbered.first > numbered.second ? [second,first] : [first,second];
    const unit = inspectDoubleBondUnit(graph,a,b);
    if (!unit) return [];
    let scope: DoubleBondNumberingScope | undefined;
    if (numbered) {
      scope = {id:owner?.id ?? "parent",locant:Math.min(numbered.first,numbered.second)};
    } else if (attachment) {
      scope = {id:"substituent-attachment",locant:attachment.locant,attachment};
    }
    if (scope && unit.configuration && (!derivation || geometry?.locant === scope.locant || scope.id === "substituent-attachment")) {
      const written = `${scope.locant}${unit.configuration}`;
      if (geometry && derivation?.name === name && [written,unit.configuration].includes(geometry.text)
        && name.slice(geometry.start,geometry.end) === geometry.text) scope.written = {text:geometry.text,start:geometry.start};
      else if (!owner || scope.id === "substituent-attachment") {
        const token = tokens.includes(written) ? written
          : tokens.filter(value=>/[EZ]$/.test(value)).length === 1 ? unit.configuration : "";
        if (token && tokens.filter(value=>value===token).length === 1) {
          scope.written = {text:token,start:prefix![0].indexOf("(")+1+tokens.slice(0,tokens.indexOf(token))
            .reduce((length,value)=>length+value.length+1,0)};
        }
      }
    }
    return [{unit,scope,decision:doubleBondDecision(unit,label,scope)}];
  }).sort((left,right) => (left.scope?.locant ?? Infinity) - (right.scope?.locant ?? Infinity));
  if (!units.length) return [];

  const original = steps.find(candidate => candidate.semanticRole === "stereo" || candidate.componentKind === "stereo");
  const number = original?.number ?? String(1+Math.max(0,...steps.map(step=>Number(step.number)||0))).padStart(2,"0");
  const step: PriorityReasoningStep = original ?? {number,title:en?"Stereochemistry":"Estereoquímica",
    explanation:"",fragmentTargets:{},componentIds:[],source,semanticRole:"stereo"};
  const previous = [step.fragments,...step.fragments?.additionalFragments ?? []].filter(
    (fragment):fragment is ReasoningNameFragment => Boolean(fragment && !fragment.semanticId?.startsWith("stereo:ez:")));
  const targets = {...step.fragmentTargets};
  const fragments: ReasoningNameFragment[] = [...previous];
  const add = (fragment: ReasoningNameFragment, locants: ReasoningVisualTarget["locants"] = []) => {
    const id = reasoningFragmentId(number,fragment);
    targets[id] = {stepNumber:number,fragmentId:id,atomIds:fragment.atomIds ?? [],bondIds:fragment.bondIds ?? [],locants};
    fragments.push(fragment);
  };
  for (const {unit,scope} of units) {
    const [a,b] = unit.atomIds;
    const id = `stereo:ez:${Math.min(a,b)}:${Math.max(a,b)}`;
    const locant = scope?.locant;
    const atoms = unit.atomIds, bonds:[number,number][] = [atoms];
    const attached = scope?.id === "substituent-attachment" ? scope.attachment : undefined;
    const endpointLocants: ReasoningVisualTarget["locants"] = locant === undefined ? []
      : attached ? [[attached.parentAtomId,locant]] : [[a,locant],[b,locant+1]];
    const bondLabel = attached
      ? en ? `C=C attachment at C${locant}` : `Enlace C=C de unión en C${locant}`
      : locant === undefined ? `C=C (${a}–${b})` : `C${locant}=C${locant+1}`;
    add({text:bondLabel,label:en?`Select double bond ${bondLabel}`:`Seleccionar doble enlace ${bondLabel}`,
      kind:"stereo", semanticId:`${id}:bond`,atomIds:atoms,bondIds:bonds},endpointLocants);
    if (scope?.written) {
      const written = scope.written;
      const descriptorId = scope.id === "parent" ? `stereo:ez:${locant}` : `${id}:descriptor`;
      add({...written,kind:"stereo",semanticId:descriptorId,
        label:en?`E/Z descriptor at position ${locant}`:`Descriptor E/Z en la posición ${locant}`,
        atomIds:atoms,bondIds:bonds},attached ? [[attached.parentAtomId,scope.locant]] : [[a,scope.locant]]);
      const parentContribution = scope.id === "parent" ? input.parentUnsaturation?.find(item =>
        item.bondType === "double" && item.locant === scope.locant && item.atomIds[0] === a && item.atomIds[1] === b
        && (item.text === String(locant) || item.text.startsWith(`${locant}-`))
        && name.slice(item.start, item.start + item.text.length) === item.text) : undefined;
      const locantStart = written.text.startsWith(String(locant)) ? written.start
        : parentContribution?.start;
      const locantAtomId = attached?.parentAtomId ?? a;
      if (locantStart !== undefined) add({text:String(locant),start:locantStart,kind:"numbering",
        semanticId:`${descriptorId}:locant`,atomIds:[locantAtomId],bondIds:[],locant:scope.locant,
        label:en?`Locant C${locant}`:`Localizador C${locant}`},[[locantAtomId,scope.locant]]);
    }
    for (const [index,end] of unit.ends.entries()) {
      const location = doubleBondEndpointLabel(unit,index,language,scope);
      add({text:location,label:en?`Select endpoint ${location}`:`Seleccionar extremo ${location}`,
        kind:"stereo",semanticId:`${id}:end:${end.atomId}`,atomIds:[end.atomId],bondIds:[]},
        attached ? [[end.atomId,end.atomId===attached.parentAtomId ? locant! : 1]]
          : locant === undefined ? [] : [[end.atomId,locant+index]]);
      for (const [i,ligand] of end.ligands.entries()) {
        if (ligand.atomId === null) continue;
        const rank = end.comparison ? i === end.comparison.higher ? 1 : 2 : undefined;
        const description = label(end.atomId,ligand,language);
        const text = rank ? en ? `${location} · ${rank === 1 ? "higher" : "lower"}-priority ligand`
          : `${location} · ligando de prioridad ${rank === 1 ? "mayor" : "menor"}` : `${location} · ${description}`;
        add({text,label:en?`Select ${text}`:`Seleccionar ${text}`,kind:"stereo",structuralReference:"cip-priority-branch",
          semanticId:locant !== undefined && scope?.id === "parent" && rank
            ? `stereo:ez:${locant}:C${locant+index}:priority${rank}` : `${id}:ligand:${end.atomId}:${ligand.atomId}`,
          atomIds:[end.atomId,...ligand.branchAtomIds],bondIds:ligand.branchBondIds});
      }
    }
  }
  const decisions = units.flatMap(item => item.decision ? [item.decision] : []);
  const hasTetrahedral = previous.some(fragment => /^(?:stereo-center:|stereo:rs:)/.test(fragment.semanticId ?? ""));
  step.explanation = [hasTetrahedral && source !== "local" ? step.explanation : "",
    ...units.map(({unit,scope,decision}) => decision?.explanation[language] ?? explainDoubleBond(unit,language,label,scope))]
    .filter(Boolean).join(" ");
  step.doubleBondUnits = units;
  step.fragments = {...fragments[0]!,additionalFragments:fragments.slice(1)};
  step.fragmentTargets = targets;
  step.target = unionTarget(number,fragments.flatMap(fragment => {
    const target = targets[reasoningFragmentId(number,fragment)];
    return target ? [target] : [];
  }));
  if (decisions.length) {
    step.decisionIds = [...step.decisionIds ?? [],...decisions.map(decision=>decision.id)];
    const parentDescriptors = units.flatMap(({scope,decision}) => scope?.id === "parent" && scope.written && decision ? [{scope,decision}] : []);
    if (parentDescriptors.length > 1 && parentDescriptors.every(({scope},i) => i === 0
      || scope.written!.start > parentDescriptors[i-1]!.scope.written!.start)) {
      const first = parentDescriptors[0]!.decision;
      first.rule += "; P-93.4.2.1.2";
      first.why!.en += " The parent E/Z descriptors are cited in increasing locant order.";
      first.why!.es += " Los descriptores E/Z del padre se citan por orden creciente de localizador.";
    }
    step.advancedExplanation = numberingDecisionRationale(step.advancedExplanation,decisions,language);
  }
  if (!original) steps.push(step);
  return decisions;
}

export function addTetrahedralStereoEvidence(input: {
  steps: PriorityReasoningStep[]; graph: GeneratedMolecule; language: AppLanguage;
  profile?: "blue-book-2013" | "iupac-1979-legacy"; source: PriorityReasoningStep["source"];
  derivation?: ValidatedNameDerivation; numberedAtoms?: ReadonlyMap<number, number>; preserveExplanation?: boolean;
  substituentAttachments?: readonly VerifiedSubstituentAttachment[];
}) {
  const { steps, graph, derivation, language, source } = input;
  const normative = input.profile === "blue-book-2013";
  if (!normative && source !== "FULL") return;
  const components = derivation?.components ?? [];
  const en = language === "en";
  const assigned = new Map(getTetrahedralStereoCenters(graph).map(center => [center.atomId, center.configuration]));
  const centers = [...new Set([...getPotentialTetrahedralStereoCenterIds(graph), ...assigned.keys()])];
  if (!centers.length) return;
  const original = steps.find(candidate => candidate.semanticRole === "stereo" || candidate.componentKind === "stereo");
  const number = original?.number ?? String(1+Math.max(0,...steps.map(candidate => Number(candidate.number)||0))).padStart(2,"0");
  const step: PriorityReasoningStep = original ?? {
    number, title: en ? "Stereochemistry" : "Estereoquímica", explanation: "",
    fragmentTargets: {}, componentIds: [], source, semanticRole: "stereo",
  };
  const targets = { ...step.fragmentTargets };
  const decisions: PedagogicalDecision[] = [];
  const elementNames: Record<number, [string, string]> = { 1: ["hydrogen", "hidrógeno"], 6: ["carbon", "carbono"],
    7: ["nitrogen", "nitrógeno"], 8: ["oxygen", "oxígeno"], 9: ["fluorine", "flúor"],
    16: ["sulfur", "azufre"], 17: ["chlorine", "cloro"], 35: ["bromine", "bromo"], 53: ["iodine", "yodo"] };
  const explanations: string[] = [], fragments: ReasoningNameFragment[] = [];
  const repeatedPriorityEvidence=new Map<string,string>();
  const parent=components.find(component=>component.id==="parent");
  const parentMap=new Map(parent?.numbering);
  const outerLocant=(id:number)=>input.numberedAtoms?.get(id)??parentMap.get(id);
  centers.sort((a,b)=>(Number(outerLocant(a))||Infinity)-(Number(outerLocant(b))||Infinity));
  for (const centerId of centers) {
    const evidence = inspectTetrahedralCipPriorities(graph, centerId, normative);
    if (!evidence && !normative) continue;
    const configuration = assigned.get(centerId);
    const inParent=parent?.atomIds.includes(centerId)??false;
    const containingSubstituent=components.find(component=>component.role==="substituent"
      &&component.parentId==="parent"&&component.atomIds.includes(centerId));
    const descriptor=configuration&&components.find(component=>component.id.startsWith("stereo-")
      &&component.atomIds.length===1&&component.atomIds[0]===centerId
      &&component.numbering.some(([id,n])=>id===centerId&&component.text===`${n}${configuration}`));
    const internalLocants=[...new Set(components.filter(component=>containingSubstituent
      &&(component.id===containingSubstituent.id||component.parentId===containingSubstituent.id))
      .flatMap(component=>component.internalNumbering??[]).filter(([id])=>id===centerId).map(([,n])=>n))];
    const attached = input.substituentAttachments?.find(item => item.internalNumbering?.has(centerId));
    const locant=attached?.internalNumbering?.get(centerId) ?? outerLocant(centerId) ?? (!inParent&&containingSubstituent
      ? (descriptor ? descriptor.numbering[0]?.[1] : undefined) ?? (internalLocants.length===1?internalLocants[0]:undefined)
      : undefined);
    const namedSideChain=containingSubstituent&&components.find(component=>component.parentId===containingSubstituent.id
      &&component.role==="prefix"&&component.atomIds.length>=2
      &&component.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
    const label=(lang:AppLanguage)=>typeof locant === "number"
      ? attached ? lang==="en" ? `C${locant} of the ${attached.substituentName} substituent`
        : `C${locant} del sustituyente ${attached.substituentName}`
        : !inParent&&containingSubstituent?lang==="en"?`C${locant} of the ${namedSideChain?localizedCitationName(namedSideChain.text,lang):"side-chain"} substituent`:`C${locant} de la cadena ${namedSideChain?localizedCitationName(namedSideChain.text,lang):"lateral"} sustituyente`:`C${locant}`
      : lang==="en"?"The indicated stereogenic carbon":"El carbono estereogénico señalado";
    const centerLabel = label(language);
    const ligandLabel=(priority: NonNullable<typeof evidence>["priorities"][number], lang:AppLanguage)=>{
      if (!priority.ringPath || priority.atomId===null) return describeCipLigand(graph,centerId,priority,lang);
      const rootLocant=!attached && (inParent || !containingSubstituent) ? outerLocant(priority.atomId) : undefined;
      return typeof rootLocant==="number"
        ? lang==="en"?`ring path via C${rootLocant}`:`ruta del anillo por C${rootLocant}`
        : lang==="en"?`ring path via carbon (atom ${priority.atomId})`:`ruta del anillo por carbono (átomo ${priority.atomId})`;
    };
    const verified = normative && evidence ? tetrahedralDecision({ graph, evidence, configuration,
      center: { label: { en: label("en"), es: label("es") }, locant: typeof locant==="number"?locant:undefined,
        numberingScope: attached ? "substituent-attachment" : inParent||input.numberedAtoms?.has(centerId)?"parent":containingSubstituent?.id },
      ligandLabel }) : undefined;
    if (verified) {
      if(descriptor)verified.decision.nameFragments=[descriptor.text];
      else if ((attached || evidence?.monocycle) && configuration) {
        const written = [step.fragments,...step.fragments?.additionalFragments ?? []].find(fragment =>
          fragment?.semanticId === `stereo:rs:${centerId}` && fragment.text === `${locant}${configuration}`
          && fragment.atomIds?.length===1 && fragment.atomIds[0]===centerId);
        if (written) verified.decision.nameFragments = [written.text];
      }
      decisions.push(verified.decision);
      explanations.push(verified.decision.explanation[language]);
    }
    const priorities = verified?.priorities ?? (evidence?.monocycle ? [] : evidence?.priorities ?? []);
    const configurationText=configuration
      ?en?`Under the CIP convention, at ${centerLabel}, if priority 4 points away, the 1→2→3 order is ${configuration==="R"?"clockwise":"counterclockwise"}, giving ${configuration}. The molecular graph specifies ${configuration} at ${centerLabel}; the displayed 2D orientation alone does not assign the descriptor.`
        :`Según la convención CIP, en ${centerLabel}, si la prioridad 4 apunta hacia atrás, el recorrido 1→2→3 es ${configuration==="R"?"horario":"antihorario"} y corresponde a ${configuration}. El grafo molecular especifica ${configuration} en ${centerLabel}; la orientación 2D por sí sola no asigna el descriptor.`
      :en?`The molecular graph specifies no configuration at ${centerLabel}, so no R/S descriptor is added there.`
        :`El grafo molecular no especifica una configuración en ${centerLabel}; no se añade allí un descriptor R/S.`;
    if (!verified) explanations.push(normative
      ? en ? `${centerLabel} is stereogenic${configuration?` with specified configuration ${configuration}`:" with unspecified configuration"}. The available evidence does not establish a complete CIP priority explanation for these ligands.`
        : `${centerLabel} es estereogénico${configuration?` y tiene configuración ${configuration} especificada`:" y su configuración está sin especificar"}. La evidencia disponible no permite fundamentar todas las prioridades CIP de estos ligandos.`
      : en ? `${centerLabel} is stereogenic: its four ligands have distinct CIP priorities. ${configurationText}`
        : `${centerLabel} es estereogénico: sus cuatro ligandos tienen prioridades CIP distintas. ${configurationText}`);
    fragments.push({ text: centerLabel, structuralReference: "stereogenic-center",
      label: en ? `Select stereogenic center ${centerLabel}` : `Seleccionar centro estereogénico ${centerLabel}`,
      kind: "stereo", semanticId: `stereo-center:${centerId}`, atomIds: [centerId], bondIds: [] });
    const centerFragment = fragments.at(-1)!;
    let fragmentId = reasoningFragmentId(step.number, centerFragment);
    targets[fragmentId] = { stepNumber: step.number, fragmentId, atomIds: [centerId], bondIds: [],
      locants: typeof locant==="number"?[[centerId,locant]]:[] };

    // Only show priority controls for an unspecified center if the ranking
    // is backed by the bounded Rule 1a proof.
    if (!configuration && !verified) continue;

    const prioritySignature=JSON.stringify(priorities.map(priority=>[
      ligandLabel(priority,language),priority.firstDifference?.sphere??null,
      priority.firstDifference?.higherAtomicNumber??null,priority.firstDifference?.lowerAtomicNumber??null,
    ]));
    const previousCenter=repeatedPriorityEvidence.get(prioritySignature);
    if(!normative && previousCenter)explanations.push(en
      ?`At ${centerLabel}, the ligand descriptions and CIP comparisons match those at ${previousCenter}.`
      :`En ${centerLabel}, las descripciones de los ligandos y las comparaciones CIP coinciden con las de ${previousCenter}.`);
    else repeatedPriorityEvidence.set(prioritySignature,centerLabel);

    for (const priority of priorities) {
      const difference = priority.firstDifference;
      const next=priority.rank<4?priorities.find(item=>item.rank===priority.rank+1):undefined;
      const branchDisplay=ligandLabel(priority,language);
      const comparedBranch=next?ligandLabel(next,language):undefined;
      let comparisonTarget=comparedBranch;
      if(comparedBranch&&en&&/^(?:hydroxyl|carboxyl) group|^aromatic ring/.test(comparedBranch))comparisonTarget=`the ${comparedBranch}`;
      if(comparedBranch&&!en&&(comparedBranch.startsWith("grupo ")||comparedBranch.startsWith("anillo aromático")))comparisonTarget=`al ${comparedBranch}`;
      const comparison=difference&&next&&priority.atomId!==null&&next.atomId!==null
        ?difference.sphere===1
          ?en?` Compared with ${comparisonTarget}, the atoms directly attached to the stereocenter differ: ${elementNames[difference.higherAtomicNumber]?.[0]??"the higher-priority atom"} outranks ${elementNames[difference.lowerAtomicNumber]?.[0]??"the other atom"}.`
            :` ${comparisonTarget?.startsWith("al ")?"Frente ":"Frente a "}${comparisonTarget}, difieren los átomos unidos directamente al centro estereogénico: ${elementNames[difference.higherAtomicNumber]?.[1]??"el elemento de mayor prioridad"} tiene prioridad sobre ${elementNames[difference.lowerAtomicNumber]?.[1]??"el otro elemento"}.`
          :en?` The first atoms of these two ligands match; farther along the groups, ${elementNames[difference.higherAtomicNumber]?.[0]??"the higher-priority atom"} outranks ${elementNames[difference.lowerAtomicNumber]?.[0]??"the other atom"}.`
            :` Los primeros átomos de estas dos ramas coinciden; más adelante, ${elementNames[difference.higherAtomicNumber]?.[1]??"el elemento de mayor prioridad"} tiene prioridad sobre ${elementNames[difference.lowerAtomicNumber]?.[1]??"el otro elemento"}.`
        :"";
      const reason = difference
        ? comparison
        : en ? " It is the lowest-ranked ligand." : " Es el ligando de menor prioridad.";
      const englishBranch=/^(?:hydroxyl|carboxyl) group|^aromatic ring/.test(branchDisplay)?`the ${branchDisplay}`:branchDisplay;
      const spanishBranch=branchDisplay.startsWith("grupo ")||branchDisplay.startsWith("anillo aromático")
        ?`al ${branchDisplay}`:branchDisplay==="hidrógeno"?"al hidrógeno":`a ${branchDisplay}`;
      if(!normative && !previousCenter)explanations.push(en ? `Priority ${priority.rank} is ${englishBranch}.${reason}`
        : `La prioridad ${priority.rank} corresponde ${spanishBranch}.${reason}`);
      if (priority.atomId === null) continue;
      const branchLabel = normative && !verified ? branchDisplay : en ? `Priority ${priority.rank} · ${branchDisplay}`
        : `Prioridad ${priority.rank} · ${branchDisplay}`;
      const branch: ReasoningNameFragment = { text: branchLabel, structuralReference: "cip-priority-branch",
        label: en ? `Select ${branchLabel}` : `Seleccionar ${branchLabel}`, kind: "stereo",
        semanticId: `stereo-ligand:${centerId}:${priority.rank}`, atomIds: priority.branchAtomIds,
        bondIds: priority.branchBondIds };
      fragments.push(branch);
      fragmentId = reasoningFragmentId(step.number, branch);
      targets[fragmentId] = { stepNumber: step.number, fragmentId,
        atomIds: branch.atomIds ?? [], bondIds: branch.bondIds ?? [], locants: [] };
    }
  }
  for (const component of components.filter(item => item.id.startsWith("stereo-"))) {
    const fragment: ReasoningNameFragment = { text: component.text,
      label: en ? `Select descriptor (${component.text})` : `Seleccionar descriptor (${component.text})`,
      kind: "stereo", semanticId: `stereo-descriptor:${component.id}`, start: component.start,
      language, atomIds: component.atomIds, bondIds: [] };
    fragments.push(fragment);
    const fragmentId = reasoningFragmentId(step.number, fragment);
    targets[fragmentId] = { stepNumber: step.number, fragmentId,
      atomIds: component.atomIds, bondIds: [], locants: component.numbering };
  }
  if (!fragments.length) return;
  const retained = (source!=="FULL" || step.doubleBondUnits?.length) && step.fragments
    ? [step.fragments,...step.fragments.additionalFragments??[]] : [];
  const parts = [...retained,...fragments];
  step.explanation = [input.preserveExplanation || step.doubleBondUnits?.length ? step.explanation : "",...explanations].filter(Boolean).join(" ");
  step.fragments = { ...parts[0]!, additionalFragments: parts.slice(1) };
  step.fragmentTargets = targets;
  step.target = unionTarget(step.number,[...(step.target?[step.target]:[]),
    ...parts.flatMap(part => {
      const target=targets[reasoningFragmentId(step.number,part)];
      return target ? [target] : [];
    })]);
  if (decisions.length) {
    step.semanticRole = "stereo";
    step.tetrahedralDecisions = decisions;
    step.decisionIds = [...step.decisionIds??[],...decisions.map(decision => decision.id)];
    const references = [...new Set(decisions.flatMap(decision => decision.rule.split("; ")))];
    step.advancedExplanation = step.doubleBondUnits?.length
      ? numberingDecisionRationale(step.advancedExplanation,decisions,language)
      : [step.advancedExplanation,...decisions.map(decision=>decision.why?.[language]),
        `IUPAC ${references.join("; ")}.`].filter(Boolean).join(" ");
  }
  if (!original) steps.push(step);
}

/** Retain additional chemical views available before reconciliation. Never
 * attach a name locant or an individual identity to a swappable occurrence. */
function retainStructuralControls(step:PriorityReasoningStep, allSteps:PriorityReasoningStep[], evidence:StructuralDerivation,
  language:AppLanguage, graph:GeneratedMolecule, derivation:ValidatedNameDerivation) {
  const signature=(atoms:readonly number[],bonds:readonly (readonly [number,number])[])=>JSON.stringify([
    [...atoms].sort((a,b)=>a-b),bonds.map(([a,b])=>[Math.min(a,b),Math.max(a,b)].join(":")).sort()]);
  const seen=new Set(allSteps.flatMap(s=>Object.values(s.fragmentTargets).map(t=>signature(t.atomIds,t.bondIds))));
  const namedComponentIds=new Set(allSteps.flatMap(s=>s.componentIds));
  const namedAtoms=new Set(allSteps.flatMap(s=>[s.fragments,...s.fragments?.additionalFragments??[]]
    .filter((fragment):fragment is ReasoningNameFragment=>Boolean(fragment&&namedComponentIds.has(fragment.semanticId??"")))
    .flatMap(fragment=>fragment.atomIds??[])));
  const structural=buildStructuralPriorityReasoning({derivation:evidence,language});
  const symmetry=analyzeStructuralEquivalence(graph,graph);
  if(!symmetry)return;
  const retained:ReasoningNameFragment[]=[];
  for(const region of structural.steps) {
    if(!region.fragments || region.componentKind==="candidate carbon skeleton"
      || region.componentKind==="connected fragment")continue;
    if(["ringSystem","amine fragment"].includes(region.componentKind??"")
      && region.target?.atomIds.length
      && region.target.atomIds.every(atomId=>namedAtoms.has(atomId)))continue;
    for(const fragment of [region.fragments,...region.fragments.additionalFragments??[]]) {
      const original=region.fragmentTargets[reasoningFragmentId(region.number,fragment)];
      if(!original)continue;
      const key=signature(original.atomIds,original.bondIds);
      if(seen.has(key) || symmetry.mappings.some(map=>signature(original.atomIds.map(id=>map.get(id)!),
        original.bondIds.map(([a,b])=>[map.get(a)!,map.get(b)!]))!==key))continue;
      seen.add(key);
      const hasAuthoredParentExplanation=step.title===(language==="en"?"Parent structure":"Estructura principal")
        &&(step.explanation.startsWith("The aromatic ring is the parent because")
          ||step.explanation.startsWith("El anillo aromático es la estructura principal porque"));
      const source=evidence.components.find(component=>component.id===fragment.semanticId);
      const hydroxyl=source?.kind==="hydroxyl"?hydroxylPresentation(original.atomIds,graph,derivation.components,language):undefined;
      const part={...fragment,additionalFragments:undefined,
        ...(hydroxyl?{text:hydroxyl.label,label:language==="en"?`Select ${hydroxyl.label}`:`Seleccionar ${hydroxyl.label}`}:{}),
        ...(hasAuthoredParentExplanation?{explanation:undefined}:{})};
      const id=reasoningFragmentId(step.number,part);
      step.fragmentTargets[id]={...original,fragmentId:id,stepNumber:step.number,locants:[]};
      retained.push(part);
    }
  }
  if(step.fragments && retained.length)step.fragments={...step.fragments,
    additionalFragments:[...step.fragments.additionalFragments??[],...retained]};
}

function addAcyloxyReasoning(steps: PriorityReasoningStep[], derivation: ValidatedNameDerivation,
  graph: GeneratedMolecule, language: AppLanguage, parent: NameComponent, suffix: NameComponent, acyloxy: NameComponent) {
  const regions = resolveAcyloxyRegions(derivation, graph, parent, suffix, acyloxy);
  if (!regions) return;
  const en = language === "en";
  const functionStep = steps.find(step => step.componentIds.includes(suffix.id));
  const parentStep = steps.find(step => step.componentIds.includes(parent.id));
  const numberingStep = steps.find(step => step.title === (en ? "Numbering" : "Numeración"));
  const substituentStep = steps.find(step => step.componentIds.includes(acyloxy.id));
  if (!functionStep || !parentStep || !numberingStep || !substituentStep) return;

  type Region = Pick<ReasoningVisualTarget, "atomIds" | "bondIds">;
  type RegionControl = ReasoningNameFragment & Region;
  const control = (semanticId: string, text: string, kind: ReasoningNameFragment["kind"], region: Region): RegionControl =>
    ({ semanticId, text, kind, label: en ? `Select ${text}` : `Seleccionar ${text}`, ...region });
  const replace = (step: PriorityReasoningStep, componentId: string, ...controls: RegionControl[]) => {
    const current = step.fragments ? [step.fragments, ...(step.fragments.additionalFragments ?? [])] : [];
    const fragments = current.flatMap(fragment => {
      if (fragment.semanticId !== componentId) return [fragment];
      delete step.fragmentTargets[reasoningFragmentId(step.number, fragment)];
      return controls;
    });
    for (const fragment of controls) {
      const fragmentId = reasoningFragmentId(step.number, fragment);
      step.fragmentTargets[fragmentId] = { stepNumber: step.number, fragmentId, atomIds: fragment.atomIds,
        bondIds: fragment.bondIds, locants: [] };
    }
    step.fragments = fragments.length ? { ...fragments[0], additionalFragments: fragments.slice(1) } : undefined;
  };

  functionStep.explanation = en ? "The carboxylic acid (–COOH) is the principal function and gives the parent its name, benzoic acid."
    : "El ácido carboxílico (–COOH) es la función principal y da nombre a la estructura principal, el ácido benzoico.";
  replace(functionStep, suffix.id, control(suffix.id, en ? "Carboxyl group" : "Grupo carboxilo", "function", regions.carboxyl));
  parentStep.explanation = en ? "Benzoic acid includes the aromatic ring and the carboxyl group."
    : "El ácido benzoico comprende el anillo aromático y el grupo carboxilo.";
  replace(parentStep, parent.id, control(parent.id, en ? "Benzoic acid" : "Ácido benzoico", "parent", regions.parent),
    control("name:aromatic-ring", en ? "Aromatic ring" : "Anillo aromático", "parent", regions.ring));
  numberingStep.explanation = en
    ? `Ring C1 bears the carboxyl group and C${regions.locant} bears the substituent. The external carboxyl carbon is outside the C1–C6 numbering.`
    : `El C1 del anillo lleva el carboxilo y el C${regions.locant} lleva el sustituyente. El carbono carboxílico externo queda fuera de la numeración C1–C6.`;
  replace(numberingStep, parent.id);

  const term = en ? acyloxy.text : acyloxy.labelEs ?? "aciloxi";
  const acylTerm = en ? (regions.methyl ? "Acetyl" : "Acyl") : (regions.methyl ? "acetilo" : "acilo");
  substituentStep.explanation = en
    ? `The complete ${term} group is attached at ring C${regions.locant}. It contains an ester, while the carboxylic acid remains the principal function. The smaller selections show parts of the substituent.`
    : `El grupo ${term} completo se une al C${regions.locant} del anillo. Contiene un éster y el ácido carboxílico conserva la prioridad. Las selecciones menores muestran partes del sustituyente.`;
  const subregions = [
    control(acyloxy.id, en ? `${term} group` : `Grupo ${term}`, "substituent", regions.acyloxy),
    control("name:linking-oxygen", en ? "Linking oxygen" : "Oxígeno de unión", "substituent", regions.linker),
    control("name:acyl", en ? `${acylTerm} fragment` : `Fragmento ${acylTerm}`,
      "substituent", regions.acyl),
    control("name:acyl-carbonyl", en ? `${acylTerm} carbonyl` : `Carbonilo del ${acylTerm}`,
      "substituent", regions.carbonyl),
  ];
  if (regions.methyl) subregions.push(control("name:acetyl-methyl", en ? "Acetyl methyl" : "Metilo del acetilo",
    "substituent", regions.methyl));
  replace(substituentStep, acyloxy.id, ...subregions);

  // Each of these steps already has a control for its complete region.
  for (const step of [functionStep, parentStep, substituentStep]) {
    if (step.componentIds.length === 1) step.target = undefined;
  }
}

function buildSubstitutedArylAcidFragments(steps: PriorityReasoningStep[], derivation: ValidatedNameDerivation,
  graph: GeneratedMolecule, language: AppLanguage) {
  const byId = new Map(derivation.components.map(component => [component.id, component]));
  const parent = byId.get("parent"), suffix = byId.get("suffix"), aryl = byId.get("aryl"), alkyl = byId.get("aryl-prefix");
  if (derivation.principalGroup !== "carboxylicAcid" || !parent || !suffix || !aryl || !alkyl
    || !/(?:anoic acid|anoico)$/.test(parent.text) || aryl.locant !== 2 || alkyl.parentId !== "aryl") return;
  const atomById = new Map(graph.atoms.map(atom => [atom.id, atom]));
  const parentStep = steps.find(step => step.title === (language === "en" ? "Parent structure" : "Estructura principal"));
  const numberingStep = steps.find(step => step.title === (language === "en" ? "Numbering" : "Numeración"));
  const substituentStep = steps.find(step => step.title === (language === "en" ? "Substituents and locants" : "Sustituyentes y localizadores"));
  if (!parentStep || !numberingStep || !substituentStep) return;
  // This specialized acid/aryl presentation uses position controls below;
  // remove the generic whole-component controls and duplicate locants first.
  numberingStep.fragments = undefined;
  numberingStep.fragmentTargets = {};
  numberingStep.target = undefined;
  const bondKey = (a:number,b:number) => `${Math.min(a,b)}:${Math.max(a,b)}`;
  const validBond = (a:number,b:number) => graph.bonds.some(([x,y]) => bondKey(a,b) === bondKey(x,y));
  const merge = (...regions: {atomIds: readonly number[]; bondIds: readonly (readonly [number,number])[]}[]) => ({
    atomIds: [...new Set(regions.flatMap(region => region.atomIds))],
    bondIds: [...new Map(regions.flatMap(region => region.bondIds).filter(([a,b]) => validBond(a,b))
      .map(([a,b]) => [bondKey(a,b), [a,b] as [number,number]])).values()],
  });
  const add = (step:PriorityReasoningStep, semanticId:string, text:string, kind:ReasoningNameFragment["kind"], target:ReturnType<typeof merge>, locants:readonly (readonly [number,number|string])[] = []) => {
    const fragment:ReasoningNameFragment = { semanticId, text, kind, label:language === "en" ? `Select ${text}` : `Seleccionar ${text}`,
      atomIds:target.atomIds,bondIds:target.bondIds };
    const id=reasoningFragmentId(step.number,fragment);
    step.fragments=step.fragments?{...step.fragments,additionalFragments:[...(step.fragments.additionalFragments??[]),fragment]}:fragment;
    step.fragmentTargets[id]={stepNumber:step.number,fragmentId:id,atomIds:target.atomIds,bondIds:target.bondIds,locants};
  };
  const acid = merge(parent,suffix);
  if (acid.atomIds.length!==5 || acid.atomIds.some(id=>!atomById.has(id)) || acid.bondIds.length!==4) return steps;
  parentStep.explanation=language==="en" ? "Propane identifies the three-carbon parent chain; the carboxyl group supplies the principal acid suffix."
    : "Propan- identifica la cadena principal de tres carbonos; el grupo carboxilo aporta el sufijo del ácido.";
  // The shared parent-skeleton producer owns root and saturation. This
  // specialized lesson already establishes the chain count.
  parentStep.parentFacts={chainCount:true};
  parentStep.fragments=undefined; parentStep.fragmentTargets={};
  add(parentStep,"name:parent-acid",language === "en" ? "propanoic acid" : "ácido propanoico","parent",acid);
  add(parentStep,"parent",language === "en" ? "propanoic acid chain" : "cadena del ácido propanoico","parent",parent);
  const parentC2=parent.numbering.find(([,locant])=>locant===2)?.[0], ringC1=aryl.numbering.find(([,locant])=>locant===1)?.[0];
  const parentBond=parentC2===undefined?undefined:aryl.bondIds.find(([a,b])=>a===parentC2&&aryl.atomIds.includes(b)||b===parentC2&&aryl.atomIds.includes(a));
  if (parentC2===undefined || ringC1===undefined || !parentBond || !validBond(...parentBond)) return steps;
  const addLocant = (semanticId:string, text:string, label:string, atomId:number, locant:number|string,
    relatedAtomIds:readonly number[] = [], bondIds:readonly (readonly [number,number])[] = [],
    presentation?:ReasoningNameFragment["controlPresentation"]) => {
    const atomIds=[atomId,...relatedAtomIds];
    const fragment:ReasoningNameFragment = {semanticId,text,kind:"numbering",label,atomIds,controlPresentation:presentation};
    const id=reasoningFragmentId(numberingStep.number,fragment);
    numberingStep.fragments=numberingStep.fragments
      ? {...numberingStep.fragments,additionalFragments:[...(numberingStep.fragments.additionalFragments??[]),fragment]}
      : fragment;
    numberingStep.fragmentTargets[id]={stepNumber:numberingStep.number,fragmentId:id,atomIds,bondIds,locants:[[atomId,locant]]};
  };
  const parentLocants=parent.numbering.filter(([,locant])=>[1,2,3].includes(Number(locant)));
  for(const [atomId,locant] of parentLocants) addLocant(`name:parent-locant-${locant}`,String(locant),
    language === "en" ? `Propanoic acid chain C${locant}` : `Cadena del ácido propanoico C${locant}`,atomId,locant,
    atomId===parentC2?[ringC1]:[],atomId===parentC2?[parentBond]:[],
    {scopeId:parent.id,scopeLabel:language==="en"?"Parent chain":"Cadena principal",positionLabel:`C${locant}`,
      category:atomId===parentC2?"written-locant":locant===1?"numbering-reference":"structural-numbering",
      level:atomId===parentC2?"primary":locant===1?"secondary":"complementary"});
  const ringIds=aryl.atomIds.filter(id=>(atomById.get(id)?.element??"C")==="C" && !alkyl.atomIds.includes(id));
  const ringEdges=graph.bonds.filter(([a,b])=>ringIds.includes(a)&&ringIds.includes(b)).map(([a,b])=>[a,b] as [number,number]);
  if (ringIds.length!==6 || ringEdges.length!==6) return steps;
  const alkylAttachment=alkyl.bondIds.find(([a,b])=>alkyl.atomIds.includes(a)!==alkyl.atomIds.includes(b));
  const arylC4=aryl.numbering.find(([,locant])=>locant===4)?.[0];
  if (!alkylAttachment || !validBond(...alkylAttachment) || arylC4===undefined) return steps;
  const ringSubstituentBond=alkylAttachment.find(id=>ringIds.includes(id));
  if (ringSubstituentBond===undefined || ringSubstituentBond!==arylC4) return steps;
  const internalBonds=alkyl.bondIds.filter(([a,b])=>alkyl.atomIds.includes(a)&&alkyl.atomIds.includes(b));
  if (internalBonds.length!==alkyl.atomIds.length-1 || alkyl.atomIds.some(id=>(atomById.get(id)?.element??"C")!=="C")) return steps;
  add(substituentStep,"name:phenyl","fenilo","substituent",{atomIds:ringIds,bondIds:ringEdges});
  if(ringC1===undefined)return steps;
  addLocant("name:phenyl-locant-1","1",language === "en" ? "Phenyl ring C1" : "Anillo fenilo C1",ringC1,1,[],[],
    {scopeId:aryl.id,scopeLabel:language==="en"?"Aromatic ring":"Anillo aromático",positionLabel:"C1",category:"numbering-reference",level:"secondary"});
  addLocant("name:phenyl-locant-4","4",language === "en" ? "Phenyl ring C4" : "Anillo fenilo C4",arylC4,4,[],[alkylAttachment],
    {scopeId:aryl.id,scopeLabel:language==="en"?"Aromatic ring":"Anillo aromático",positionLabel:"C4",category:"written-locant",level:"primary"});
  const rooted=alkyl.atomIds.find(id=>validBond(id,ringSubstituentBond));
  const adjacency=new Map(alkyl.atomIds.map(id=>[id,[] as number[]]));
  for(const [a,b] of internalBonds){adjacency.get(a)?.push(b);adjacency.get(b)?.push(a);}
  const paths:number[][]=[];
  const walk=(id:number,previous:number,path:number[])=>{const next=(adjacency.get(id)??[]).filter(other=>other!==previous);if(!next.length)paths.push(path);else for(const other of next)walk(other,id,[...path,other]);};
  if (rooted===undefined) return steps;
  walk(rooted,-1,[rooted]);
  const longest=Math.max(...paths.map(path=>path.length));
  const backbones=paths.filter(path=>path.length===longest);
  const orientations=backbones.flatMap(path=>[path,[...path].reverse()]).filter(path=>path[0]===rooted);
  const numberingCandidates=orientations.map(path=>{const map=new Map(path.map((id,index)=>[id,index+1]));for(const id of alkyl.atomIds)if(!map.has(id)){const attached=(adjacency.get(id)??[]).find(neighbor=>map.has(neighbor));if(attached)map.set(id,map.get(attached)!);}return map;});
  const canonical=numberingCandidates[0];
  const locants=canonical?[...canonical].map(([id,locant])=>[id,locant] as [number,number]):[];
  const internalC2=locants.find(([,locant])=>locant===2)?.[0];
  const displayedAlkylLocants=new Set<number>();
  for(const [atomId,locant] of locants) if((locant===1||locant===2||locant===3)&&!displayedAlkylLocants.has(locant)) {
    displayedAlkylLocants.add(locant);
    addLocant(`name:alkyl-locant-${locant}`,String(locant),
      language === "en" ? `2-methylpropyl substituent C${locant}` : `Sustituyente 2-metilpropilo C${locant}`,atomId,locant,[],[],
      {scopeId:alkyl.id,scopeLabel:language==="en"?"Alkyl substituent":"Sustituyente alquilo",positionLabel:`C${locant}`,
        category:atomId===internalC2||atomId===rooted?"numbering-reference":"structural-numbering",
        level:atomId===internalC2?"primary":atomId===rooted?"secondary":"complementary"});
  }
  const alkylLabel=language === "en" ? "2-methylpropyl" : "2-metilpropilo";
  const explanation=language === "en" ? `The rooted substituent is –CH₂–CH(CH₃)₂; its internal C2 numbering starts at the ring attachment and is independent of parent C2.`
    : `El sustituyente tiene estructura –CH₂–CH(CH₃)₂; su numeración interna comienza en el punto de unión al anillo y es independiente del C2 de la estructura principal.`;
  add(substituentStep,"name:2-methylpropyl",alkylLabel,"substituent",{atomIds:alkyl.atomIds,bondIds:[...internalBonds,alkylAttachment]},internalC2?[[internalC2,2]]:[]);
  substituentStep.explanation=explanation;
  numberingStep.explanation=language === "en" ? "Parent C2, phenyl C1/C4, and substituent C2 belong to independent numbering systems."
    : "El C2 de la estructura principal, los C1/C4 del fenilo y el C2 del sustituyente pertenecen a sistemas de numeración independientes.";
  return steps;
}

function buildNSubstitutedAmideFragments(steps: PriorityReasoningStep[], derivation: ValidatedNameDerivation,
  graph: GeneratedMolecule, language: AppLanguage) {
  const byId = new Map(derivation.components.map(component => [component.id, component]));
  const parent = byId.get("parent"), suffix = byId.get("suffix"), aryl = byId.get("aryl");
  const hydroxy = derivation.components.find(component => component.id.startsWith("aryl-prefix") && component.text === "hydroxy");
  if (derivation.principalGroup !== "amide" || !parent || parent.text !== "acetamide" || !suffix || !aryl || aryl.locant !== "N" || !hydroxy
    || hydroxy.locant !== 4 || !aryl.numbering.some(([,value])=>value===4)) return;
  const visual = validatedNameTargets(derivation), atoms = new Map(graph.atoms.map(atom => [atom.id, atom]));
  const parentStep = steps.find(step => step.title === (language === "en" ? "Parent structure" : "Estructura principal"));
  const numberingStep = steps.find(step => step.title === (language === "en" ? "Numbering" : "Numeración"));
  const substituentStep = steps.find(step => step.title === (language === "en" ? "Substituents and locants" : "Sustituyentes y localizadores"));
  if (!parentStep || !numberingStep || !substituentStep) return;
  const merge = (...regions: {atomIds: readonly number[]; bondIds: readonly (readonly [number,number])[]}[]) => ({
    atomIds: [...new Set(regions.flatMap(region => region.atomIds))],
    bondIds: [...new Map(regions.flatMap(region => region.bondIds).map(([a,b]) => [`${Math.min(a,b)}:${Math.max(a,b)}`, [a,b] as [number,number]])).values()],
  });
  const addControl = (step: PriorityReasoningStep, semanticId: string, text: string, kind: ReasoningNameFragment["kind"], target: ReturnType<typeof merge>) => {
    const fragment: ReasoningNameFragment = { semanticId, text, kind, label: language === "en" ? `Select ${text}` : `Seleccionar ${text}`,
      atomIds: target.atomIds, bondIds: target.bondIds };
    const fragmentId = reasoningFragmentId(step.number, fragment);
    step.fragments = step.fragments ? { ...step.fragments, additionalFragments: [...(step.fragments.additionalFragments ?? []), fragment] } : fragment;
    step.fragmentTargets[fragmentId] = { stepNumber: step.number, fragmentId, atomIds: target.atomIds, bondIds: target.bondIds, locants: [] };
  };
  const acetamide = merge(parent, suffix);
  parentStep.explanation = language === "en" ? "Acet- denotes two acyl carbons; -amide identifies C(=O)–N." : "Acet- indica dos carbonos en la parte acilo y -amida identifica el grupo C(=O)–N.";
  parentStep.fragments = undefined;
  parentStep.fragmentTargets = {};
  addControl(parentStep, "parent", language === "en" ? "acetamide" : "acetamida", "parent", acetamide);
  const nitrogen = suffix.atomIds.find(id => atoms.get(id)?.element === "N");
  const ringIds = aryl.atomIds.filter(id => (atoms.get(id)?.element ?? "C") === "C");
  const ringEdges = graph.bonds.filter(([a,b]) => ringIds.includes(a) && ringIds.includes(b)).map(([a,b]) => [a,b] as [number,number]);
  const nBond = aryl.bondIds.find(([a,b]) => (a === nitrogen && ringIds.includes(b)) || (b === nitrogen && ringIds.includes(a)));
  if (!nitrogen || !nBond || ringIds.length !== 6) return;
  addControl(parentStep, "name:N", "N-", "substituent", { atomIds: [nitrogen, nBond[0] === nitrogen ? nBond[1] : nBond[0]], bondIds: [nBond] });
  addControl(substituentStep, "name:phenyl", language === "en" ? "phenyl" : "fenilo", "substituent", { atomIds: ringIds, bondIds: ringEdges });
  const locant = aryl.numbering.find(([, value]) => value === 4)?.[0];
  const hydroxyO = hydroxy.atomIds.find(id => atoms.get(id)?.element === "O");
  const hydroxyBond = hydroxy.bondIds.find(([a,b]) => a === hydroxyO && ringIds.includes(b) || b === hydroxyO && ringIds.includes(a));
  if (!locant || !hydroxyO || !hydroxyBond) return;
  numberingStep.explanation = language === "en" ? "The carbon bonded to N is phenyl C1; hydroxy is at C4." : "El carbono unido a N es C1 del fenilo. El grupo hidroxi está en C4.";
  numberingStep.fragments = undefined;
  numberingStep.fragmentTargets = {};
  const locantFragment: ReasoningNameFragment = { semanticId: "name:phenyl-locant-4", text: "4", kind: "numbering",
    label: language === "en" ? "Phenyl ring locant 4" : "Localizador 4 del anillo fenilo", atomIds: [locant] };
  const locantId = reasoningFragmentId(numberingStep.number, locantFragment);
  numberingStep.fragments = locantFragment;
  numberingStep.fragmentTargets[locantId] = { stepNumber: numberingStep.number, fragmentId: locantId, atomIds: [locant], bondIds: [], locants: [[locant,4]] };
  addControl(substituentStep, "name:hydroxy", language === "en" ? "hydroxy" : "hidroxi", "substituent", { atomIds: [hydroxyO], bondIds: [hydroxyBond] });
  addControl(substituentStep, "name:4-hydroxyphenyl", language === "en" ? "4-hydroxyphenyl" : "4-hidroxifenilo", "substituent",
    merge({ atomIds: ringIds, bondIds: ringEdges }, visual.aryl, { atomIds: [nitrogen], bondIds: [nBond] }));
  return steps;
}

function structuralLabel(component: StructuralComponent, language: AppLanguage) {
  if (language === "es") return component.kindEs ?? component.kind;
  return component.kind;
}

function structuralFragmentLabel(component: StructuralComponent, language: AppLanguage) {
  return language === "en" ? component.displayLabel ?? structuralLabel(component, language)
    : component.displayLabelEs ?? structuralLabel(component, language);
}

function studentStructuralLabel(component: StructuralComponent, language: AppLanguage, graph?: GeneratedMolecule) {
  const en = language === "en";
  const labels: Partial<Record<StructuralComponent["kind"], string>> = en ? {
    carboxylicAcid: "Carboxyl group", ester: "Ester group", amide: "Amide group", carbonyl: "Carbonyl group",
    hydroxyl: "Hydroxy group", ringSystem: "Ring system", stereo: "Stereogenic centre", "N-bound methyl": "N-methyl group",
    "phenoxy fragment": "Phenoxy group", "substituted phenoxy fragment": "Substituted phenoxy group", "methoxy fragment": "Methoxy group",
    "amine fragment": "Amine group", "trifluoromethyl group": "Trifluoromethyl group", "ether linkage": "Ether linkage",
    "benzyl fragment": "Benzylic motif · ring + CH₂", "carbohydrate backbone": "Carbohydrate chain", "ring oxygen": "Ring oxygen",
    hemiacetal: "Hemiacetal group", hemiketal: "Hemiketal group", "configurational reference": "Configurational reference",
    "anomeric centre": "Anomeric centre", "candidate carbon skeleton": "Carbon chain",
    "aromatic ring locant": "Aromatic ring substituent", "aromatic substituent fragment": "Aromatic substituent",
    "connected fragment": "Connected substituent",
  } : {
    carboxylicAcid: "Grupo carboxilo", ester: "Grupo éster", amide: "Grupo amida", carbonyl: "Grupo carbonilo",
    hydroxyl: "Grupo hidroxilo", ringSystem: "Sistema de anillos", stereo: "Centro estereogénico", "N-bound methyl": "Grupo N-metilo",
    "phenoxy fragment": "Grupo fenoxi", "substituted phenoxy fragment": "Grupo fenoxi sustituido", "methoxy fragment": "Grupo metoxi",
    "amine fragment": "Grupo amina", "trifluoromethyl group": "Grupo trifluorometilo", "ether linkage": "Enlace éter",
    "benzyl fragment": "Motivo bencílico · anillo + CH₂", "carbohydrate backbone": "Cadena de carbohidrato", "ring oxygen": "Oxígeno del anillo",
    hemiacetal: "Grupo hemiacetal", hemiketal: "Grupo hemicetal", "configurational reference": "Referencia configuracional",
    "anomeric centre": "Centro anomérico", "candidate carbon skeleton": "Cadena de carbonos",
    "aromatic ring locant": "Sustituyente del anillo aromático", "aromatic substituent fragment": "Sustituyente aromático",
    "connected fragment": "Sustituyente conectado",
  };
  if (component.kind === "connected fragment") {
    const raw = structuralFragmentLabel(component, language);
    if (/CF3-substituted aryl ether/i.test(raw) || /éter arílico con CF3/i.test(raw))
      return en ? "Aryl ether branch with trifluoromethyl" : "Rama de éter arílico con trifluorometilo";
    if (/Aryl ether branch/i.test(raw) || /Rama de éter arílico/i.test(raw))
      return en ? "Aryl ether branch" : "Rama de éter arílico";
    if (/Aromatic branch/i.test(raw) || /Rama aromática/i.test(raw))
      return en ? "Phenyl branch" : "Rama fenilo";
    if (/Nitrogen-containing (?:branch|fragment)/i.test(raw) || /(?:Rama nitrogenada|Fragmento con nitrógeno)/i.test(raw))
      return en ? "Nitrogen-containing fragment (C–N bond)" : "Fragmento con nitrógeno (enlace C–N)";
    if (/Acyclic carbon fragment/i.test(raw) || /Fragmento carbonado acíclico/i.test(raw))
      return en ? "Carbon branch" : "Rama carbonada";
    return undefined;
  }
  if (component.kind === "aromatic ring locant")
    return language === "en" ? component.displayLabel ?? "Aromatic ring substituent"
      : component.displayLabelEs ?? "Sustituyente del anillo aromático";
  if (component.kind === "ringSystem") {
    if (component.ringBenzene) return structuralFragmentLabel(component, language);
    const aromatic = component.ringAromatic ?? (graph?.rings ?? []).some(ring => ring.kind === "aromatic"
      && ring.atomIds.length === component.atomIds.length && ring.atomIds.every(id => component.atomIds.includes(id)));
    return language === "en" ? aromatic ? "Aromatic ring" : "Ring system"
      : aromatic ? "Anillo aromático" : "Sistema de anillos";
  }
  if (component.kind === "amine fragment") {
    const raw = structuralFragmentLabel(component, language);
    if(component.displayLabel==="Aromatic ring nitrogen")return en?"Aromatic ring nitrogen":"Nitrógeno del anillo aromático";
    const match = raw.match(/(primary|secondary|tertiary)/i) ?? raw.match(/(primaria|secundaria|terciaria)/i);
    if (match) return en ? `${match[1]![0]!.toUpperCase()}${match[1]!.slice(1)} amine` : `Amina ${match[1]!.toLowerCase()}`;
  }
  if (component.kind === "substituted phenoxy fragment" || component.kind === "phenoxy fragment"
    || component.kind === "aromatic substituent fragment") {
    const raw = structuralFragmentLabel(component, language);
    const ringIndex = raw.match(/^(?:Ring|Anillo)\s+(\d+):/i)?.[1];
    const prefix = ringIndex ? `${en ? "Ring" : "Anillo"} ${ringIndex}: ` : "";
    if (component.kind === "phenoxy fragment") return `${prefix}${en ? "Phenoxy group" : "Grupo fenoxi"}`;
    if (component.nomenclature) return `${prefix}${component.nomenclature[en ? "name" : "nameEs"]}`;
    if (component.kind === "substituted phenoxy fragment") return `${prefix}${en ? "Substituted phenoxy group" : "Grupo fenoxi sustituido"}`;
  }
  return labels[component.kind] ?? (component.kind === "fragment connection" ? undefined : structuralLabel(component, language));
}

function studentStructuralExplanation(component: StructuralComponent, language: AppLanguage, derivation: StructuralDerivation,
  graph?: GeneratedMolecule) {
  const en = language === "en";
  if(graph){
    const kinds:Partial<Record<StructuralComponent["kind"],string[]>>={
      carboxylicAcid:["carboxyl"],ester:["ester"],amide:["amide"],carbonyl:["carbonyl"],
      hydroxyl:["hydroxyl","phenolic-hydroxyl"],"ether linkage":["ether"],"amine fragment":["amine"]
    };
    const role=heteroatomEvidence(graph).find(r=>kinds[component.kind]?.includes(r.role)
      &&r.atomIds.every(id=>component.atomIds.includes(id)));
    if(role)return heteroatomRoleExplanation(role,language);
  }
  const child = component.parentComponentId
    ? derivation.components.find(candidate => candidate.id === component.parentComponentId) : undefined;
  const childName = studentStructuralLabel(component, language, graph);
  const containerName = child ? studentStructuralLabel(child, language, graph) : undefined;
  if (component.kind === "phenoxy fragment" && component.nomenclature) return en
    ? "The aromatic ring joins the carbon chain through an ether oxygen, forming a phenoxy group. The attachment carbon is ring C1."
    : "El anillo aromático se une a la cadena de carbonos mediante un oxígeno éter y forma un grupo fenoxi. El carbono de unión es C1 del anillo.";
  if (component.nomenclature) {
    const local = component.nomenclature;
    const connection = local.connection === "phenoxy" ? (en ? "through an ether oxygen" : "mediante un oxígeno éter")
      : local.connection === "benzyl" ? (en ? "through a methylene group" : "mediante un grupo metileno")
      : local.connection === "phenylamino" ? (en ? "through an –NH– group" : "mediante un grupo –NH–")
      : (en ? "directly through a ring carbon" : "directamente mediante un carbono del anillo");
    const locants = local.substituents.map(item => `C${item.position} ${language === "en" ? item.name : item.nameEs}`);
    const parentLocant = local.parentAttachmentLocant;
    const localNumbering = locants.length
      ? en
        ? `Numbering starts at the ring attachment as C1; the lowest locant set places the ring substituents at ${locants.join(", ")}.`
        : `La numeración comienza en el punto de unión del anillo como C1; el conjunto más bajo sitúa los sustituyentes en ${locants.join(", ")}.`
      : en ? "The ring attachment is C1." : "El punto de unión corresponde a C1 del anillo.";
    const parent = parentLocant === undefined ? "" : en
      ? ` It joins the identified carbon chain at C${parentLocant}.`
      : ` Se une a la cadena de carbonos identificada en C${parentLocant}.`;
    const result = en
      ? `${local.name} is used because this ring connects to the rest of the molecule ${connection}. ${localNumbering}${parent}`
      : `Se usa ${local.nameEs} porque este anillo se conecta con el resto de la molécula ${connection}. ${localNumbering}${parent}`;
    return result;
  }

  let explanation: string;
  switch (component.kind) {
    case "carboxylicAcid": explanation = en ? "The C(=O)–OH arrangement is a carboxyl group." : "La estructura C(=O)–OH corresponde a un grupo carboxilo."; break;
    case "ester": explanation = en ? "The C(=O)–O–C arrangement identifies an ester linkage." : "La estructura C(=O)–O–C identifica un enlace éster."; break;
    case "amide": explanation = en ? "The C(=O)–N arrangement identifies an amide." : "La estructura C(=O)–N identifica una amida."; break;
    case "carbonyl": explanation = en ? "The C=O bond forms a carbonyl group." : "El enlace C=O forma un grupo carbonilo."; break;
    case "hydroxyl": explanation = en ? "This C–OH group is a hydroxyl group." : "Este grupo C–OH es un grupo hidroxilo."; break;
    case "ringSystem": {
      const raw = structuralFragmentLabel(component, language);
      const external=raw.match(/external bonds (.+)$/i)?.[1]??raw.match(/enlaces externos (.+)$/i)?.[1];
      explanation = en
        ? external ? `The ring has external bonds ${external}; the element pairs show the different attachments.`
          : /attached through O/i.test(raw) ? "The benzene ring connects to the rest of the structure through an ether oxygen (C–O)."
          : /direct C–C attachment/i.test(raw) ? "A direct C–C bond connects the benzene ring to the rest of the structure."
          : /C–O attachment/i.test(raw) ? "The ring connects to the rest of the structure through a C–O bond."
          : (component.ringAromatic ?? (graph?.rings ?? []).some(ring => ring.kind === "aromatic" && ring.atomIds.length === component.atomIds.length && ring.atomIds.every(id => component.atomIds.includes(id)))) ? "This is an aromatic ring." : "These atoms form a ring system."
        : external ? `El anillo presenta enlaces externos ${external}; los pares de elementos muestran las distintas conexiones.`
          : /unido por O/i.test(raw) ? "El anillo bencénico se conecta con el resto de la estructura mediante un oxígeno éter (C–O)."
          : /unión directa C–C/i.test(raw) ? "Un enlace C–C directo conecta el anillo bencénico con el resto de la estructura."
          : /unión C–O/i.test(raw) ? "El anillo se conecta con el resto de la estructura mediante un enlace C–O."
          : (component.ringAromatic ?? (graph?.rings ?? []).some(ring => ring.kind === "aromatic" && ring.atomIds.length === component.atomIds.length && ring.atomIds.every(id => component.atomIds.includes(id)))) ? "Este es un anillo aromático." : "Estos átomos forman un sistema de anillos.";
      break;
    }
    case "candidate carbon skeleton": explanation = en
      ? `This region contains a continuous chain of ${component.atomIds.length} carbon atoms.`
      : `Esta región contiene una cadena continua de ${component.atomIds.length} átomos de carbono.`; break;
    case "connected fragment": {
      const region = new Set(component.atomIds);
      const boundary = component.bondIds.filter(([a, b]) => region.has(a) !== region.has(b));
      const connections = graph ? [...new Set(boundary.map(([a, b]) => {
        const inside = region.has(a) ? a : b, outside = region.has(a) ? b : a;
        const left = graph.atoms.find(atom => atom.id === inside)?.element ?? "C";
        const right = graph.atoms.find(atom => atom.id === outside)?.element ?? "C";
        const bond = graph.bonds.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
        if (!bond) return null;
        const symbol = bond[2] === 2 ? "=" : bond[2] === 3 ? "≡" : "–";
        return `${left}${symbol}${right}`;
      }).filter((connection): connection is string => connection !== null))] : [];
      explanation = en
        ? `This ${childName?.toLowerCase() ?? "branch"} attaches to the carbon chain${connections.length ? ` through ${connections.join(" and ")}` : ""}.`
        : `Esta ${childName?.toLowerCase() ?? "rama"} se une a la cadena de carbonos${connections.length ? ` mediante ${connections.join(" y ")}` : ""}.`;
      break;
    }
    case "amine fragment": explanation = en ? `The nitrogen has the bonds of a ${childName?.toLowerCase() ?? "amine"}.` : `El nitrógeno presenta los enlaces propios de una ${childName?.toLowerCase() ?? "amina"}.`; break;
    case "N-bound methyl": explanation = en ? "A methyl group is bonded directly to the nitrogen atom." : "Un grupo metilo está unido directamente al nitrógeno."; break;
    case "trifluoromethyl group": explanation = en ? "This carbon is bonded to three fluorine atoms, forming a trifluoromethyl group (–CF₃)." : "Este carbono está unido a tres átomos de flúor y forma un grupo trifluorometilo (–CF₃)."; break;
    case "ether linkage": explanation = en ? "The C–O–C arrangement is an ether linkage." : "La estructura C–O–C es un enlace éter."; break;
    case "benzyl fragment": explanation = en ? "The aromatic ring connects through a methylene group (–CH₂–)." : "El anillo aromático se conecta mediante un grupo metileno (–CH₂–)."; break;
    case "phenoxy fragment": explanation = en ? "The aromatic ring connects to the rest of the molecule through an ether oxygen; this is a phenoxy group." : "El anillo aromático se conecta con el resto de la molécula mediante un oxígeno éter; es un grupo fenoxi."; break;
    case "substituted phenoxy fragment": explanation = en ? "This phenoxy group carries the aromatic substituents shown in the controls." : "Este grupo fenoxi contiene los sustituyentes aromáticos indicados en los controles."; break;
    case "methoxy fragment": explanation = en ? "The oxygen joins the aromatic ring to a methyl group, forming methoxy." : "El oxígeno une el anillo aromático con un grupo metilo y forma metoxi."; break;
    case "stereo": explanation = en ? `The molecular structure specifies configuration ${component.evidence.match(/\b([RS])\b/)?.[1] ?? ""} at this centre.` : `La estructura molecular especifica la configuración ${component.evidence.match(/\b([RS])\b/)?.[1] ?? ""} en este centro.`; break;
    case "aromatic ring locant": explanation = en ? "This ring position carries the indicated substituent." : "Esta posición del anillo lleva el sustituyente indicado."; break;
    case "aromatic substituent fragment": explanation = en ? "The aromatic substituent and its internal positions are shown here." : "Aquí se muestra el sustituyente aromático y sus posiciones internas."; break;
    case "carbohydrate backbone": explanation = en ? `The structure contains a ${component.atomIds.length}-carbon carbohydrate chain.` : `La estructura contiene una cadena de carbohidrato de ${component.atomIds.length} carbonos.`; break;
    case "ring oxygen": explanation = en ? "This oxygen is part of the ring." : "Este oxígeno forma parte del anillo."; break;
    case "hemiacetal": explanation = en ? "This carbon is bonded to the ring oxygen and a hydroxyl group." : "Este carbono está unido al oxígeno del anillo y a un grupo hidroxilo."; break;
    case "hemiketal": explanation = en ? "This carbon is bonded to the ring oxygen and a hydroxyl group." : "Este carbono está unido al oxígeno del anillo y a un grupo hidroxilo."; break;
    case "anomeric centre": explanation = en ? "The marked carbon is the anomeric centre." : "El carbono señalado es el centro anomérico."; break;
    case "configurational reference": explanation = en ? "This centre sets the configurational reference for the carbohydrate." : "Este centro establece la referencia configuracional del carbohidrato."; break;
    case "fragment connection": return "";
    default: explanation = en ? "This part of the structure is identified in the molecule." : "Esta parte de la estructura se identifica en la molécula.";
  }
  if (component.kind === "ringSystem" || component.kind === "N-bound methyl") return explanation;
  if (component.kind === "trifluoromethyl group" && child?.kind === "substituted phenoxy fragment") {
    const position = child.nomenclature?.substituents.find(item => /trifluoromethyl|trifluorometil/i.test(item.name))?.position;
    if (position !== undefined) return en
      ? `${explanation} It is attached at C${position} of the phenoxy ring.`
      : `${explanation} Se une en C${position} del anillo fenoxi.`;
  }
  if (component.kind === "phenoxy fragment" && child?.kind === "substituted phenoxy fragment") {
    const substituent = child.nomenclature?.substituents.map(item => `C${item.position} ${en ? item.name : item.nameEs}`).join(", ");
    return en
      ? `The phenoxy ring carries ${substituent || "the indicated ring substituent"}.`
      : `El anillo fenoxi lleva ${substituent || "el sustituyente indicado"}.`;
  }
  if (child && childName && containerName) return en
    ? `${explanation} The ${childName.toLowerCase()} is part of the ${containerName.toLowerCase()}.`
    : `${explanation} El ${childName.toLowerCase()} forma parte del ${containerName.toLowerCase()}.`;
  return explanation;
}

/** Presents only chemical features established by structural evidence. It does
 * not turn a structural region into a verified name component or parent. */
export function buildStructuralPriorityReasoning(input: { derivation: StructuralDerivation; language: AppLanguage;
  parentSelection?: ParentSelectionEvidence; graph?:GeneratedMolecule; profile?:'blue-book-2013'|'iupac-1979-legacy' }): PriorityReasoningModel {
  const { derivation, language } = input;
  const ranks: Record<StructuralComponent["kind"], number> = {
    carboxylicAcid: 0, ester: 0, amide: 0, carbonyl: 0, hydroxyl: 0,
    "candidate carbon skeleton": 1, "carbohydrate backbone": 1,
    ringSystem: 2, "connected fragment": 3,
    "phenoxy fragment": 3, "methoxy fragment": 3, "substituted phenoxy fragment": 4,
    "fragment connection": 9, "amine fragment": 1, "trifluoromethyl group": 1, "ether linkage": 1, "benzyl fragment": 3,
    "N-bound methyl": 4, "ring oxygen": 4, hemiacetal: 4, hemiketal: 4,
    "aromatic substituent fragment": 3, "aromatic ring locant": 4,
    "configurational reference": 5, "anomeric centre": 5, stereo: 5,
  };
  const studentComponents = derivation.components.filter(component => component.kind !== "fragment connection"
    && studentStructuralLabel(component, language, input.graph) !== undefined);
  const isStructuralMotif=(component:StructuralComponent)=>{
    const local=component.nomenclature;
    return component.kind==="aromatic substituent fragment"&&Boolean(local)
      &&![local!.name,local!.nameEs].some(name=>derivation.name.text.toLowerCase().includes(name.toLowerCase()));
  };
  const kinds = [...new Set(studentComponents.map(component => component.kind))]
    .sort((a, b) => ranks[a] - ranks[b] || a.localeCompare(b));
  const steps = kinds.map((kind, index): PriorityReasoningStep => {
    const number = String(index + 1).padStart(2, "0"), group = studentComponents.filter(component => component.kind === kind);
    const labelFor = (component: StructuralComponent) => {
      const base = studentStructuralLabel(component, language, input.graph) ?? structuralFragmentLabel(component, language);
      const peers = group.filter(item => studentStructuralLabel(item, language, input.graph) === base);
      if (peers.length < 2) return base;
      return `${base} · ${peers.indexOf(component) + 1}`;
    };
    const fragments = group.flatMap(component => {
      const label = labelFor(component);
      const structuralMotif=isStructuralMotif(component);
      const visibleLabel=structuralMotif&&!/^(Motivo|Structural motif)/i.test(label)
        ?(language==="en"?`Structural motif · ${label}`:`Motivo estructural · ${label}`):label;
      const whole = { text: visibleLabel, label: language === "en" ? `Select ${visibleLabel}` : `Seleccionar ${visibleLabel}`,
        ...(structuralMotif?{structuralReference:"local-structural-role" as const,
          controlPresentation:{category:"internal-component" as const,level:"secondary" as const,
            scopeId:"structural-motifs",scopeLabel:language==="en"?"Structural motifs":"Motivos estructurales",positionLabel:visibleLabel}}:{}),
        kind: "substituent" as const, semanticId: component.id, atomIds: component.atomIds, bondIds: component.bondIds };
      const nested = (component.nestedSelections ?? []).map(selection => {
        const text = language === "en" ? selection.label : selection.labelEs;
        return { text, label: language === "en" ? `Select ${text}` : `Seleccionar ${text}`,
          kind: "substituent" as const, semanticId: `${component.id}:${selection.id}`,
          atomIds: selection.atomIds, bondIds: selection.bondIds };
      });
      return [whole, ...nested];
    });
    const fragmentTargets: Record<string, ReasoningVisualTarget> = {};
    group.forEach(component => {
      const fragmentsForComponent = [
        { semanticId: component.id, atomIds: component.atomIds, bondIds: component.bondIds, locants: component.numbering ?? [] },
        ...(component.nestedSelections ?? []).map(selection => ({ semanticId: `${component.id}:${selection.id}`,
          atomIds: selection.atomIds, bondIds: selection.bondIds, locants: selection.locants })),
      ];
      for (const target of fragmentsForComponent) {
        const fragment = fragments.find(item => item.semanticId === target.semanticId);
        if (!fragment) continue;
        const fragmentId = reasoningFragmentId(number, fragment);
        fragmentTargets[fragmentId] = { stepNumber: number, fragmentId, atomIds: target.atomIds,
          bondIds: target.bondIds, locants: target.locants };
      }
    });
    const signature = (component: StructuralComponent) => JSON.stringify([
      [...component.atomIds].sort((a, b) => a - b), component.bondIds.map(([a, b]) => `${Math.min(a, b)}:${Math.max(a, b)}`).sort(),
    ]);
    const uniqueGroup = group.filter((component, position) => group.findIndex(other => signature(other) === signature(component)) === position);
    const componentText = (component: StructuralComponent) => {
      if(component.kind==="candidate carbon skeleton" && input.graph){
        const fact=parentSkeletonExplanation(input.graph,component.atomIds);
        if(fact) return (language==="en"
          ? "This candidate is a structural reference. "
          : "Este candidato es una referencia estructural. ")+fact[language];
      }
      const label=labelFor(component);
      if(isStructuralMotif(component))
        return language==="en"?"This region is a structural reference. Its label describes the detected motif and does not establish a prefix in the displayed name."
          :"Esta región es una referencia estructural. Su etiqueta describe el motivo detectado y no establece un prefijo en el nombre mostrado.";
      return studentStructuralExplanation(component, language, derivation, input.graph);
    };
    const explanation = uniqueGroup.length === 1 ? componentText(uniqueGroup[0])
      : uniqueGroup.map(component => `${labelFor(component)}: ${componentText(component)}`).join(" ");
    const visibleGroup = uniqueGroup;
    const visibleFragments = fragments.filter(fragment => visibleGroup.some(component => component.id === fragment.semanticId
      || component.nestedSelections?.some(selection => `${component.id}:${selection.id}` === fragment.semanticId)));
    const targets = visibleGroup.map(component => ({ stepNumber: number, atomIds: component.atomIds,
      bondIds: component.bondIds, locants: component.numbering ?? [] }));
    const visibleTargets = Object.fromEntries(Object.entries(fragmentTargets).filter(([fragmentId]) => {
      const semanticId = fragments.find(fragment => reasoningFragmentId(number, fragment) === fragmentId)?.semanticId;
      return visibleFragments.some(fragment => fragment.semanticId === semanticId);
    }));
    const first=visibleGroup[0];
    const label=studentStructuralLabel(first,language,input.graph) ?? structuralLabel(first,language);
    const localName=first.nomenclature?.[language==="en"?"name":"nameEs"];
    const literalName=Boolean(localName && (label===localName || label.endsWith(`: ${localName}`)));
    const title=isStructuralMotif(first) || literalName
      ? language==="en"?"Identify the aromatic structural region":"Identificar la región aromática estructural"
      : /^(?:C|N)?\d+[a-z]?$/.test(label.trim())
        ? language==="en"?"Inspect the structural position":"Examinar la posición estructural" : label;
    return { number, title, explanation,
      target: unionTarget(number, targets),
      fragments: visibleFragments[0] ? { ...visibleFragments[0], additionalFragments: visibleFragments.slice(1) } : undefined,
      fragmentTargets: visibleTargets, componentIds: visibleGroup.map(component => component.id), componentKind: kind, source: "structural" };
  });
  if(input.graph&&input.profile==='blue-book-2013')for(const step of steps){
    for(const component of derivation.components.filter(item=>step.componentIds.includes(item.id))){
      if(isStructuralMotif(component))continue;
      const decision=structuralLocantAssignmentDecision({source:component,graph:input.graph,profile:input.profile});
      if(!decision||!step.target||decision.atomIds.some(id=>!step.target!.atomIds.includes(id)))continue;
      (step.decisionIds??=[]).push(decision.id);
      const rationale=`IUPAC ${decision.rule}. ${decision.why?.[language]??''}`.trim();
      if(!step.explanation.includes(decision.explanation[language]))
        step.explanation=[step.explanation,decision.explanation[language]].filter(Boolean).join(' ');
      step.advancedExplanation=[step.advancedExplanation,rationale].filter(Boolean).join(' ');
    }
  }
  if (input.parentSelection) {
    const evidence = input.parentSelection;
    const sameRegion = (left: readonly number[], right: readonly number[]) => left.length === right.length
      && left.every(id => right.includes(id));
    const matchingStep = steps.find(step => derivation.components.some(component => step.componentIds.includes(component.id)
      && evidence.candidates.some(item => sameRegion(item.atomIds, component.atomIds))));
    if (matchingStep) matchingStep.parentSelectionEvidence = evidence;
  }
  const composition = input.graph ? buildAmineArylComposition(derivation, input.parentSelection, language,
    input.graph, String(steps.length+1).padStart(2,"0"), input.profile) : undefined;
  if (composition) steps.push(composition.step);
  const pedagogicalDecisions=input.graph&&input.profile
    ?deriveStructuralSubstituentCompositionDecisions({graph:input.graph,derivation,profile:input.profile,language}):[];
  const applied:PedagogicalDecision[]=[];
  for(const decision of pedagogicalDecisions){
    const componentId=decision.id.replace(/^substituent-composition:/,"");
    const component=derivation.components.find(c=>c.id===componentId);
    if(component&&isStructuralMotif(component))continue;
    const step=steps.find(candidate=>candidate.source==="structural"&&candidate.componentIds.includes(componentId));
    if(!step)continue;
    (step.decisionIds??=[]).push(decision.id);
    if(!step.explanation.includes(decision.explanation[language]))step.explanation=[step.explanation,decision.explanation[language]].filter(Boolean).join(" ");
    const rationale=`IUPAC ${decision.rule}. ${decision.why?.[language]??""}`.trim();
    if(!step.advancedExplanation?.includes(rationale))step.advancedExplanation=[step.advancedExplanation,rationale].filter(Boolean).join(" ");
    applied.push(decision);
  }
  if(input.graph)applied.push(...structuralDerivedMultiplicityDecisions(derivation,input.graph,steps,language,input.profile));
  if(composition?.citation)applied.push(composition.citation);
  if(input.graph) addTetrahedralStereoEvidence({ steps, graph: input.graph, language, profile: input.profile, source: "structural" });
  if (input.graph) applied.push(...addDoubleBondEvidence({steps,graph:input.graph,language,profile:input.profile,source:"structural"}));
  return { name: derivation.name.text, steps, ...(applied.length?{pedagogicalDecisions:applied}:{}) };
}

function buildAmineArylComposition(derivation:StructuralDerivation, selection:ParentSelectionEvidence|undefined,
  language:AppLanguage,graph:GeneratedMolecule,number:string,profile?:string) {
  if(selection?.level!=="rule-supported"||selection.reconciliation!=="unverified"
    ||selection.amineParentSelection?.outcome!=="acyclic-parent"||selection.amineParentSelection.rule!=="P-44.3.2")return;
  const selected=selection.candidates.find(candidate=>candidate.status==="selected-by-rule"
    &&candidate.evidenceKind==="parent"&&candidate.regionKind==="acyclic-chain"
    &&candidate.nomenclaturalAdmissibility==="candidate-unverified"&&candidate.ruleReference==="P-44.3.2");
  if(!selected)return;
  const sameRegion=(left:readonly number[],right:readonly number[])=>left.length===right.length&&left.every(id=>right.includes(id));
  const chain=derivation.components.find(component=>component.kind==="candidate carbon skeleton"&&sameRegion(component.atomIds,selected.atomIds));
  const methyl=derivation.components.find(component=>component.kind==="N-bound methyl"
    &&component.atomIds.includes(selection.amineParentSelection!.nitrogenAtomId));
  if(!chain||!methyl||!methyl.atomIds.includes(selection.amineParentSelection.nitrogenAtomId))return;
  const graphAtoms=new Set(chain.atomIds), nitrogen=selection.amineParentSelection.nitrogenAtomId;
  const pathBonds=chain.bondIds.filter(([a,b])=>graphAtoms.has(a)&&graphAtoms.has(b));
  if(pathBonds.length!==chain.atomIds.length-1||chain.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element!=="C"))return;
  const neighbors=(id:number)=>pathBonds.flatMap(([a,b])=>a===id?[b]:b===id?[a]:[]);
  const nLinks=graph.bonds.filter(([a,b,order=1])=>order===1&&(
    a===nitrogen&&graphAtoms.has(b)||b===nitrogen&&graphAtoms.has(a)))
    .map(([a,b])=>a===nitrogen?b:a);
  if(nLinks.length!==1)return;
  const chainOrder=[nLinks[0]],visited=new Set(chainOrder);let previous=nitrogen,current=nLinks[0];
  while(chainOrder.length<chain.atomIds.length){
    const next=neighbors(current).filter(id=>id!==previous&&!visited.has(id));
    if(next.length!==1)return;
    previous=current;current=next[0];visited.add(current);chainOrder.push(current);
  }
  if(neighbors(chainOrder.at(-1)!).length!==1||visited.size!==chain.atomIds.length)return;
  const locals=derivation.components.filter(component=>component.nomenclature
    &&["phenyl","phenoxy"].includes(component.nomenclature.connection)
    &&component.nomenclature.parentRule==="P-44.3.2"&&component.nomenclature.parentAttachmentLocant!==undefined);
  const attachmentFor=(component:StructuralComponent)=>component.nomenclature!.attachmentBondIds
    .flatMap(([a,b])=>[a,b]).find(id=>graphAtoms.has(id));
  const verifiedLocals=locals.filter(component=>{
    const atom=attachmentFor(component),locant=atom===undefined?-1:chainOrder.indexOf(atom)+1;
    return locant===component.nomenclature!.parentAttachmentLocant;
  });
  const phenyl=verifiedLocals.find(component=>component.nomenclature?.connection==="phenyl"&&component.nomenclature.name==="phenyl");
  const phenoxy=verifiedLocals.find(component=>component.nomenclature?.connection==="phenoxy"
    &&component.nomenclature.substituents.some(sub=>sub.name==="trifluoromethyl"));
  if(!phenyl||!phenoxy||phenyl.nomenclature!.parentAttachmentLocant!==phenoxy.nomenclature!.parentAttachmentLocant)return;
  const ringLocant=derivation.components.find(component=>component.kind==="aromatic ring locant"
    &&component.atomIds.some(id=>phenoxy.atomIds.includes(id)));
  if(!ringLocant)return;
  const parentLocant=phenyl.nomenclature!.parentAttachmentLocant!,parentAtom=chainOrder[parentLocant-1];
  if(parentAtom===undefined)return;
  const orderGroups=[
    {component:methyl,name:language==="en"?"methyl":"metil",cited:language==="en"?"N-methyl":"N-metil",locants:[] as number[]},
    {component:phenyl,name:language==="en"?"phenyl":"fenil",cited:phenyl.nomenclature![language==="en"?"name":"nameEs"],locants:[parentLocant]},
    {component:phenoxy,name:language==="en"?"trifluoromethylphenoxy":"trifluorometilfenoxi",
      cited:phenoxy.nomenclature![language==="en"?"name":"nameEs"],locants:[parentLocant]},
  ].sort((a,b)=>a.name.localeCompare(b.name,language));
  const alphabeticalOrder=describeAlphabeticalOrder(orderGroups.map(group=>({sourceName:group.cited,name:group.name,
    comparisonName:group.name.replace(/[^A-Za-z]/g,""),locants:group.locants,citedPrefix:group.cited,multiplier:"",
    complex:group.cited.includes("(")})),language);
  const en=language==="en";
  const chainLabel=en?"Propan-1-amine chain":"Cadena de propan-1-amina";
  const phenylLabel=en?`${parentLocant}-phenyl substituent`:`Sustituyente ${parentLocant}-fenil`;
  const phenoxyName=phenoxy.nomenclature![en?"name":"nameEs"];
  const phenoxyLabel=en?`${parentLocant}-[${phenoxyName}] substituent`:`Sustituyente ${parentLocant}-[${phenoxyName}]`;
  const internalLocant=ringLocant.numbering?.[0]?.[1];
  const citedOrder=orderGroups.map(group=>group.cited).join(", ");
  const explanation=en
    ? `The three-carbon chain is numbered from the end attached to the amine, giving propan-1-amine. N-methyl is attached to nitrogen; phenyl and ${phenoxyName} attach at C${parentLocant}. The prefixes are cited alphabetically by their complete names: ${citedOrder}. Ring C${internalLocant} is an internal locant of the phenoxy substituent, separate from parent C${parentLocant}. Parentheses enclose the trifluoromethyl part, and square brackets enclose the complete phenoxy substituent.`
    : `La cadena de tres carbonos se numera desde el extremo unido a la amina y da propan-1-amina. El grupo N-metil se une al nitrógeno; fenil y ${phenoxyName} se unen en C${parentLocant}. Los prefijos se citan alfabéticamente por sus nombres completos: ${citedOrder}. C${internalLocant} es un localizador interno del sustituyente fenoxi y se distingue del C${parentLocant} de la cadena. Los paréntesis encierran el grupo trifluorometil y los corchetes delimitan el sustituyente fenoxi completo.`;
  const fragments=[
    {text:chainLabel,semanticId:"composition:parent",kind:"parent" as const,atomIds:chain.atomIds,bondIds:pathBonds},
    {text:en?"N-methyl":"N-metil",semanticId:"composition:n-methyl",kind:"substituent" as const,atomIds:methyl.atomIds,bondIds:methyl.bondIds},
    {text:phenylLabel,semanticId:"composition:phenyl",kind:"substituent" as const,atomIds:phenyl.atomIds,bondIds:phenyl.bondIds},
    {text:phenoxyLabel,semanticId:"composition:phenoxy",kind:"substituent" as const,atomIds:phenoxy.atomIds,bondIds:phenoxy.bondIds},
    {text:en?`Parent locant C${parentLocant}`:`Localizador parental C${parentLocant}`,semanticId:"composition:parent-locant",
      kind:"numbering" as const,atomIds:[parentAtom],bondIds:[]},
    {text:en?`Ring locant C${internalLocant} · trifluoromethyl`:`Localizador del anillo C${internalLocant} · trifluorometil`,
      semanticId:"composition:ring-locant",kind:"numbering" as const,atomIds:ringLocant.atomIds,bondIds:ringLocant.bondIds},
  ].map(fragment=>({...fragment,label:en?`Select ${fragment.text}`:`Seleccionar ${fragment.text}`}));
  const fragmentTargets=Object.fromEntries(fragments.map(fragment=>{
    const fragmentId=reasoningFragmentId(number,fragment);
    return [fragmentId,{stepNumber:number,fragmentId,atomIds:fragment.atomIds,bondIds:fragment.bondIds,
      locants:fragment.semanticId==="composition:parent-locant"?[[parentAtom,parentLocant] as [number,number]]:[]}];
  }));
  const components=[chain,methyl,phenyl,phenoxy,ringLocant];
  const step:PriorityReasoningStep={number,title:en?"Constructing the name":"Construcción del nombre",explanation,
    target:unionTarget(number,fragments.map(fragment=>fragmentTargets[reasoningFragmentId(number,fragment)])),
    fragments:fragments[0]?{...fragments[0],additionalFragments:fragments.slice(1)}:undefined,fragmentTargets,
    componentIds:components.map(component=>component.id),source:"structural",alphabeticalOrder};
  if(!alphabeticalOrder || profile!=="blue-book-2013")return {step};
  const anchors=[...chainOrder,nitrogen];
  const peers=orderGroups.map(({component,cited},i)=>{
    const atomIds=component.atomIds.filter(id=>!anchors.includes(id));
    const bondIds=[...component.bondIds,...component.nomenclature?.attachmentBondIds??[]];
    const term=component.nomenclature?cited:cited.replace(/^N-/,"");
    const group={...alphabeticalOrder.groups[i]!,name:term,citedPrefix:term};
    return {group,start:citedOrder.indexOf(cited),token:cited,parentLocants:component===methyl?["N"]:group.locants,
      scope:chain.id,occurrences:[{atomIds,bondIds}]};
  });
  const multiplicity=structuralHalogenCounts(graph,orderGroups.flatMap(g=>g.component.nomenclature?.substituents??[]));
  const citation=applyCitationOrder(step,peers,{name:citedOrder,graph,scope:chain.id,anchors,profile,multiplicity},language);
  return {step,citation};
}
