import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { ValidatedNameDerivation } from "./validated-name-derivation.ts";
import { auditPedagogicalCoverage, type PedagogicalDecision } from "./pedagogical-decision-model.ts";
import type { PedagogicalNameInventory } from "./pedagogical-name-inventory.ts";
import { nameComponentBinding } from "./pedagogical-name-inventory.ts";
import { IUPAC_ROOTS, englishIupacRoot } from "./iupac-prefixes.ts";

/** Explain the selected skeleton using the parent decision's mapped atoms.
 * Retained heterocycles keep their structural identity without an alkane root. */
export function parentSkeletonExplanation(graph: GeneratedMolecule, ids: readonly number[]): {en:string;es:string} | undefined {
  const selected=new Set(ids);
  if(!selected.size || ids.some(id=>!graph.atoms.some(a=>a.id===id))) return;
  const element=(id:number)=>graph.atoms.find(a=>a.id===id)?.element??"C";
  const ring=(graph.rings??[]).find(r=>r.atomIds.length===selected.size && r.atomIds.every(id=>selected.has(id)));
  if(ring) {
    const carbons=ids.filter(id=>element(id)==="C").length;
    if(carbons!==selected.size) return {
      en:`The selected ring contains ${selected.size} atoms, including ${carbons} carbons and ${selected.size-carbons} heteroatoms. Their arrangement establishes the retained ring identity.`,
      es:`El anillo seleccionado contiene ${selected.size} átomos, incluidos ${carbons} carbonos y ${selected.size-carbons} heteroátomos. Su disposición establece la identidad del anillo retenido.`};
    return ring.kind==="aromatic"
      ? {en:`The parent is the aromatic ring of ${carbons} carbons; its aromatic connectivity supplies the ring name.`,es:`El padre es el anillo aromático de ${carbons} carbonos. Su conectividad aromática determina el nombre del anillo.`}
      : {en:`The parent is the closed ring of ${carbons} carbons. The cyclo- component identifies the ring.`,es:`El padre es el anillo cerrado de ${carbons} carbonos. El componente ciclo- identifica el anillo.`};
  }
  if(ids.some(id=>element(id)!=="C")) return;
  const bonds=graph.bonds.filter(([a,b])=>selected.has(a)&&selected.has(b));
  if(bonds.length!==selected.size-1 || ids.some(id=>bonds.filter(([a,b])=>a===id||b===id).length>2)) return;
  const root=IUPAC_ROOTS[selected.size], enRoot=root && englishIupacRoot(root);
  if(!root||!enRoot) return;
  const saturated=bonds.every(([, ,order=1])=>order===1);
  return {en:`The parent chain contains ${selected.size} carbons, including any characteristic-group carbon mapped into the chain. The root is ${enRoot}-. ${saturated?"Its carbon bonds are single.":"Multiple bonds determine the unsaturation ending."}`,
    es:`La cadena principal contiene ${selected.size} carbonos, incluidos los carbonos de grupos característicos que forman parte de ella. La raíz es ${root}-. ${saturated?"Sus enlaces carbono-carbono son simples.":"Los enlaces múltiples determinan la terminación de insaturación."}`};
}

/** Explain a verified parent/prefix relationship without claiming that the
 * complete name inventory is covered. One exact parent attachment is needed. */
export function mappedSinglePrefixSummary(input:{derivation:ValidatedNameDerivation;graph:GeneratedMolecule;
  language:"en"|"es";activeName:string;localizedNames?:ReadonlyMap<string,string>}):string|undefined {
  const {derivation,graph,language,activeName}=input;
  if(derivation.status!=="FULL")return;
  const parent=derivation.components.find(component=>component.id==="parent");
  const roots=derivation.components.filter(component=>component.role==="substituent"&&component.parentId==="parent");
  if(!parent||roots.length!==1||typeof roots[0].locant!=="number")return;
  const root=roots[0],site=parent.numbering.find(([,locant])=>locant===root.locant)?.[0];
  if([parent,root].some(component=>component.atomIds.some(id=>!graph.atoms.some(atom=>atom.id===id))
    || component.bondIds.some(([x,y])=>!graph.bonds.some(([a,b])=>a===x&&b===y||a===y&&b===x))))return;
  if(site===undefined||!parent.atomIds.includes(site))return;
  const attachments=root.bondIds.filter(([a,b])=>a===site&&root.atomIds.includes(b)||b===site&&root.atomIds.includes(a));
  if(attachments.length!==1 || !graph.bonds.some(([a,b])=>attachments.some(([x,y])=>a===x&&b===y||a===y&&b===x)))return;
  const parentText=language==="en"?parent.text:input.localizedNames?.get(parent.id);
  const prefixText=language==="en"?root.text:input.localizedNames?.get(root.id);
  if(!parentText||!prefixText||!activeName.includes(parentText)||!activeName.includes(prefixText))return;
  const includesParentLocant=root.numbering.some(([atom,locant])=>atom===site&&locant===root.locant);
  const prefix=includesParentLocant?prefixText.replace(/^(?:\d+(?:,\d+)*-)/,""):prefixText;
  const parentName=language==="es"&&derivation.principalGroup==="carboxylicAcid"&&/^ácido\s/i.test(activeName)
    ? `ácido ${parentText}`:parentText;
  return language==="en"
    ? `The parent contributes “${parentName}”; the complete substituent “${prefix}” is cited at parent position ${root.locant}.`
    : `La estructura principal aporta «${parentName}»; el sustituyente completo «${prefix}» se cita en la posición ${root.locant} de esa estructura.`;
}

/** Surface stem rules are bounded by the already reconciled parent profile. */
export function parentStemDecision(inventory: PedagogicalNameInventory, parentDecisionId: string): PedagogicalDecision | null {
  const stem = inventory.components.find(c=>c.aspect==="stem"), form = inventory.parentForm;
  if (!stem || !form || inventory.limitations.length || stem.evidence !== "available") return null;
  const suffix=inventory.components.find(c=>c.role==="suffix")?.text;
  if (!suffix) return null;
  return {id:"name.parent-stem",kind:"parent-stem",family:"validated-parent-form",
    rule:form.mode,evidenceSource:"reconciled parent profile and exact stem interval",
    atomIds:stem.atomIds,bondIds:stem.bondIds,locants:[],numberingScope:stem.numberingScope,
    result:stem.text,nameFragments:[],componentBindings:[nameComponentBinding(stem)],dependsOn:[parentDecisionId],verification:"verified",
    explanation:form.mode === "suffix-elision" ? {
      en:`The retained parent is ${form.en}. In this suffix construction its parent ending gives way to -${suffix}, leaving the written stem ${stem.text}-. The functional locant goes between that stem and -${suffix}.`,
      es:`El padre retenido es ${form.es}. En esta construcción, la terminación del padre da paso a -${suffix} y se escribe ${stem.text}-. El localizador funcional se coloca antes de -${suffix}.`,
    } : {
      en:`The saturated parent ${form.en} supplies the stem ${stem.text}-. The verified ene unit replaces the saturated -ane ending. The characteristic suffix then follows its own locants.`,
      es:`El padre saturado ${form.es} aporta el tema ${stem.text}-. La unidad eno verificada sustituye la terminación saturada -ano. A continuación se sitúa el sufijo característico con sus propios localizadores.`,
    }};
}

/** Assemble enclosing prefixes before their suffix-bearing parent, preserving
 * each branch's internal scope. This consumes existing parent/child mappings. */
export function scopedNameAssemblyDecision(derivation: ValidatedNameDerivation, inventory: PedagogicalNameInventory,
  graph: GeneratedMolecule): PedagogicalDecision | null {
  const assembly=inventory.components.find(c=>c.aspect==="scope");
  const parent=derivation.components.find(c=>c.id==="parent");
  const branches=derivation.components.filter(c=>c.role==="substituent" && c.parentId==="parent").sort((a,b)=>a.start-b.start);
  const nested=branches.flatMap(branch=>derivation.components.filter(c=>c.parentId===branch.id && typeof c.locant==="number")
    .map(child=>({branch,child})));
  if (!parent || !assembly || inventory.limitations.length || !nested.length
    || inventory.name!==derivation.name || inventory.sourceName!==derivation.name
    || !derivation.components.some(c=>c.role==="suffix")) return null;
  const insideEn=nested.map(({branch,child})=>`Inside “${branch.text}”, locant ${child.locant} places “${child.text}” within that branch.`).join(" ");
  const insideEs=nested.map(({branch,child})=>`Dentro de «${branch.text}», el localizador ${child.locant} sitúa «${child.text}» en ese sustituyente.`).join(" ");
  const order=[...branches,parent].sort((a,b)=>a.start-b.start).map(c=>c.text).join(" + ");
  return {id:"name.scoped-assembly",kind:"scope-composition",family:"mapped-components",rule:"enclosing-prefixes-and-suffix-bearing-parent",
    evidenceSource:"reconciled component hierarchy, attachment map and literal intervals",
    atomIds:graph.atoms.map(a=>a.id),bondIds:graph.bonds.map(([a,b])=>[a,b]),locants:[],result:inventory.name,
    nameFragments:[],componentBindings:[nameComponentBinding(assembly)],dependsOn:[],verification:"verified",
    explanation:{
      en:`The suffix-bearing parent is “${parent.text}”. Each enclosing branch is cited as one prefix at the parent level. ${insideEn} The outer written units assemble in the order ${order}.`,
      es:`La estructura principal que lleva el sufijo es «${parent.text}». Cada sustituyente completo se cita como un único prefijo de esa estructura. ${insideEs} Las unidades externas se ensamblan en el orden ${order}.`,
    }};
}

/** Explain whole-name composition only after every expected semantic unit has
 * its own exact, visible, verified decision. Coverage still enforces the same
 * dependencies independently, so this assertion cannot fill a missing unit. */
export function completeNameAssemblyDecision(derivation: ValidatedNameDerivation, inventory: PedagogicalNameInventory,
  graph: GeneratedMolecule, decisions: readonly PedagogicalDecision[], steps: readonly {explanation:string;advancedExplanation?:string;decisionIds?:string[]}[],
  presentation?: Pick<PedagogicalDecision, "id" | "family" | "explanation">): PedagogicalDecision | null {
  const assembly=inventory.components.find(c=>c.aspect==="assembly");
  const parent=derivation.components.find(c=>c.id==="parent");
  const suffix=derivation.components.find(c=>c.role==="suffix");
  if(!assembly || !parent || (!suffix && !presentation) || inventory.limitations.length || inventory.name!==derivation.name
    || inventory.sourceName!==derivation.name || assembly.text!==derivation.name) return null;
  const {componentCoverage,coverage} = auditPedagogicalCoverage({name:derivation.name,chemicalStatus:derivation.status,inventory,
    componentIds:[],decisions,plan:[],steps:steps.map(step=>({...step,title:"",componentIds:[],decisionIds:step.decisionIds??[]}))});
  const units = componentCoverage.filter(c => c.componentId !== assembly.id);
  if (coverage === "unverified" || !units.length || units.some(c => c.status !== "explained")) return null;
  const verified: Omit<PedagogicalDecision, "id" | "family" | "explanation"> = {
    kind:"name-assembly",rule:"compose-only-fully-explained-mapped-components",
    evidenceSource:"exact component intervals, visible verified decisions, reconciled parent-child hierarchy and recorded syntax",
    atomIds:graph.atoms.map(atom=>atom.id),bondIds:graph.bonds.map(([a,b])=>[a,b]),locants:[],numberingScope:"parent",result:inventory.name,
    nameFragments:[],componentBindings:[nameComponentBinding(assembly)],dependsOn:[...new Set(units.flatMap(c=>c.decisionIds))],verification:"verified",
  };
  if (presentation) return {...verified,...presentation};
  if (!suffix) return null;
  const branches=derivation.components.filter(c=>c.role==="substituent" && c.parentId==="parent").sort((a,b)=>a.start-b.start);
  const nested=branches.flatMap(branch=>derivation.components.filter(c=>c.parentId===branch.id && typeof c.locant==="number")
    .map(child=>({branch,child})));
  const has=(aspect:string)=>inventory.components.some(c=>c.aspect===aspect);
  const delimiters=inventory.syntax.some(token=>/[()[\]{}]/.test(token.text));
  const stereo=Boolean(derivation.stereochemicalDescriptors?.length
    || /^(?:ácido |acid )?\((?:\d*[RSEZαβ])(?:,\d*[RSEZαβ])*\)-/.test(inventory.name));
  const enParts=["the parent stem",...(has("locants")?["locants in their respective scopes"]:[]),
    ...(branches.length?["substituents in citation order"]:[]),...(has("multiplicity")?["multipliers for repeated groups"]:[]),
    ...(stereo?["stereochemical descriptors"]:[]),...(suffix?["the characteristic suffix"]:[]),
    ...(delimiters?["grouping marks around nested units"]:[])];
  const esParts=["el tema de la estructura principal",...(has("locants")?["los localizadores de cada ámbito"]:[]),
    ...(branches.length?["los sustituyentes en orden de cita"]:[]),...(has("multiplicity")?["los multiplicadores de grupos repetidos"]:[]),
    ...(stereo?["los descriptores estereoquímicos"]:[]),...(suffix?["el sufijo característico"]:[]),
    ...(delimiters?["los signos de agrupación de las unidades anidadas"]:[])];
  return {...verified,id:"name.complete-assembly",family:"verified-name-composition",
    explanation:{en:`Combine ${new Intl.ListFormat("en").format(enParts)}. Together they form “${inventory.name}”.`,
      es:`Se combinan ${new Intl.ListFormat("es").format(esParts)}. El nombre resultante es «${inventory.name}».`}};
}
