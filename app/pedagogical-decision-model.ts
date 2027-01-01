import type { NameComponentBinding, PedagogicalNameInventory } from "./pedagogical-name-inventory.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";

/** Presentation-neutral decisions derived from already validated chemical evidence.
 * Semantic contract: evidenceSource and atom/bond maps describe the observed
 * fact; kind, result and explanation describe its consequence; rule and why
 * provide the applicable reason when known; nameFragments/componentBindings
 * identify written contributions only when their intervals are verified.
 * dependsOn preserves the order of prerequisites. A decision need not produce
 * a name fragment, and missing rationale never constitutes proof. This layer
 * is deliberately unable to establish molecular equivalence or FULL. */
export type PedagogicalDecisionKind = "parent-recognition" | "ring-system-recognition" | "ring-fusion"
  | "conventional-numbering" | "numbering-orientation" | "parent-selection" | "substituent-recognition" | "side-chain-recognition" | "unsaturation" | "functional-priority"
  | "subordinate-functional-group" | "functional-multiplicity" | "attachment-locants" | "parent-hydrogenation" | "retained-identity" | "relative-stereochemistry" | "absolute-stereochemistry" | "name-assembly" | "parent-stem" | "scope-composition";

export type PedagogicalDecision = {
  id: string;
  kind: PedagogicalDecisionKind;
  family: string;
  rule: string;
  evidenceSource: string;
  atomIds: number[];
  bondIds: [number, number][];
  locants: (number | string)[];
  numberingScope?: string;
  /** Presentation role established by the numbering evidence producer. */
  numberingPresentation?: "consequential" | "equivalent" | "criterion-evidence" | "conventional";
  result: string;
  explanation: { en: string; es: string };
  /** Local contribution when dependent decisions are presented separately. */
  localExplanation?: { en: string; es: string };
  why?: { en: string; es: string };
  nameFragments: string[];
  componentBindings?: NameComponentBinding[];
  dependsOn: string[];
  verification: "verified";
};

export type PedagogicalStepPlan = {
  id: string;
  title: { en: string; es: string };
  decisionIds: string[];
  detailDecisionIds?: string[];
  componentIds: string[];
};

/** A collapsed rationale with text is available; whitespace is not evidence. */
export function hasPedagogicalRationale(text:string|undefined):boolean {
  return Boolean(text?.trim());
}

/** Local evidence verifies only this structural fact, never the complete name. */
export function selectLocalInitialDecision(input: {graph: GeneratedMolecule; profile: "blue-book-2013" | "iupac-1979-legacy";
  analysis: {family: string; mainChain: readonly number[]; primaryFunctionalGroup?: string;
    substituents?: readonly {atomIds:readonly number[]}[];
    functionalGroups: readonly {kind:string; atomIds:readonly number[]; carbonId:number; heteroAtomId:number}[]}}): PedagogicalDecision | null {
  const {graph,analysis,profile}=input;
  if (graph.atoms.some(a=>a.charge)) return null;
  const element=(id:number)=>graph.atoms.find(a=>a.id===id)?.element ?? "C";
  const carbons=graph.atoms.filter(a=>(a.element ?? "C")==="C").map(a=>a.id);
  if (!carbons.length) return null;
  const carbonBonds=graph.bonds.filter(([a,b])=>carbons.includes(a)&&carbons.includes(b));
  const groups=analysis.functionalGroups;
  const alcohols=groups.filter(group=>group.kind==="alcohol");
  const alcohol=alcohols.length===1&&analysis.primaryFunctionalGroup==="alcohol"
    &&(groups.length===1||profile==="blue-book-2013"&&groups.every(group=>group.kind==="alcohol"||group.kind==="ether"))?alcohols[0]:undefined;
  const aromatic=analysis.family==="aromatic" && Boolean(alcohol)
    && (graph.rings??[]).some(r=>r.kind==="aromatic" && r.atomIds.includes(alcohol!.carbonId));
  if(profile==="blue-book-2013"&&!analysis.primaryFunctionalGroup&&groups.length>0&&groups.every(group=>group.kind==="ether")){
    const parent=new Set(analysis.mainChain),bonds:[number,number][]=[],atoms=new Set<number>();
    for(const group of groups){
      const oxygen=group.heteroAtomId,edges=graph.bonds.filter(([a,b])=>a===oxygen||b===oxygen);
      if(element(oxygen)!=="O"||edges.length!==2||edges.some(([, ,order])=>(order??1)!==1))return null;
      const ends=edges.map(([a,b])=>a===oxygen?b:a);
      if(ends.some(id=>element(id)!=="C")||ends.filter(id=>parent.has(id)).length!==1
        ||(graph.rings??[]).some(ring=>ring.atomIds.includes(ends.find(id=>!parent.has(id))!))
        ||!analysis.substituents?.some(sub=>group.atomIds.every(id=>sub.atomIds.includes(id))))return null;
      atoms.add(oxygen);for(const [a,b] of edges){atoms.add(a);atoms.add(b);bonds.push([a,b]);}
    }
    return {id:"initial.local",kind:"substituent-recognition",family:"local-alkoxy-prefix",
      rule:"P-59.1.9; Table 5.1; P-63.2.2",evidenceSource:"local ether connectivity and alkoxy substituent assigned to the parent",
      atomIds:[...atoms],bondIds:bonds,locants:[],result:"alkoxy",nameFragments:[],dependsOn:[],verification:"verified",
      explanation:{en:"An ether linkage is present; its alkoxy group is cited as a prefix in this substitutive name.",
        es:"Hay una unión éter; su grupo alcoxi se expresa como prefijo en este nombre sustitutivo."},
      why:{en:"The table lists alkoxy groups as prefixes, and P-63.2.2 describes their names.",
        es:"La tabla incluye los grupos alcoxi como prefijos y P-63.2.2 describe sus nombres."}};
  }
  if(profile==="blue-book-2013"&&!groups.length&&!analysis.primaryFunctionalGroup&&graph.atoms.every(a=>(a.element??"C")==="C")){
    const rings=graph.rings??[],ring=rings.length===1?rings[0]:undefined;
    if(ring&&ring.atomIds.length===analysis.mainChain.length&&ring.atomIds.every(id=>analysis.mainChain.includes(id))){
      const set=new Set(ring.atomIds),ringBonds=graph.bonds.filter(([a,b])=>set.has(a)&&set.has(b));
      if(ringBonds.length===set.size){const hasChain=graph.bonds.some(([a,b])=>set.has(a)!==set.has(b));
        return {id:"initial.local",kind:"parent-selection",family:"local-carbocyclic-parent",
          rule:hasChain?"P-52.2.8":"P-59.1.3",evidenceSource:"selected monocyclic carbon parent and molecular bonds",
          atomIds:[...ring.atomIds],bondIds:ringBonds.map(([a,b])=>[a,b] as [number,number]),locants:[],result:"ring parent",
          nameFragments:[],dependsOn:[],verification:"verified",explanation:{en:"The carbon ring supplies the parent structure.",es:"El anillo carbonado proporciona la estructura principal."}};
      }
    }
  }
  if (!aromatic && (analysis.family!=="acyclic" || (graph.rings?.length??0)>0
    || graph.bonds.some(([, ,order])=>(order??1)!==1) || carbonBonds.length!==carbons.length-1)) return null;
  const reached=new Set([carbons[0]]), pending=[carbons[0]];
  while(pending.length){const id=pending.pop()!;for(const [a,b] of carbonBonds){const next=a===id?b:b===id?a:undefined;
    if(next!==undefined&&!reached.has(next)){reached.add(next);pending.push(next);}}}
  if(reached.size!==carbons.length && !(aromatic&&groups.length>1)) return null;
  if (!alcohol && (groups.length || analysis.primaryFunctionalGroup || graph.atoms.length!==carbons.length
    || carbons.length!==analysis.mainChain.length || carbons.some(id=>!analysis.mainChain.includes(id))
    || carbons.some(id=>carbonBonds.filter(([a,b])=>a===id||b===id).length>2))) return null;
  if (alcohol && ((!aromatic||groups.length===1)&&graph.atoms.length!==carbons.length+1 || element(alcohol.heteroAtomId)!=="O"
    || !analysis.mainChain.includes(alcohol.carbonId) || !graph.bonds.some(([a,b])=>a===alcohol.carbonId&&b===alcohol.heteroAtomId||b===alcohol.carbonId&&a===alcohol.heteroAtomId)
    || graph.bonds.filter(([a,b])=>a===alcohol.heteroAtomId||b===alcohol.heteroAtomId).length!==1)) return null;
  const atomIds=alcohol?[alcohol.carbonId,alcohol.heteroAtomId]:carbons;
  const bondIds: [number,number][]=alcohol?[[alcohol.carbonId,alcohol.heteroAtomId]]:carbonBonds.map(([a,b])=>[a,b]);
  return {id:"initial.local",kind:alcohol?"functional-priority":"parent-selection",family:"local-acyclic-evidence",
    rule:profile==="iupac-1979-legacy"?(alcohol?(aromatic?"C-202.1–C-202.2":"C-201.1"):"A-1.1"):(alcohol?(aromatic?"P-34.1.1.3; P-63.1.1.1":"P-15.1.7.2.1; P-59.1.2"):"P-15.1.7.1.1; P-59.1.3"),
    evidenceSource:"local carbon connectivity and functional-group analysis; complete name not independently reconciled",
    atomIds,bondIds,locants:[],result:aromatic?"phenol":alcohol?"alcohol":"acyclic hydrocarbon",nameFragments:[],dependsOn:[],verification:"verified",
    explanation:aromatic?{en:"The hydroxyl group is bonded directly to an aromatic ring carbon, making it phenolic.",
      es:"El hidroxilo está unido directamente a un carbono del anillo aromático, por lo que es fenólico."}
      :alcohol?{en:"The graph contains one hydroxyl group attached to the carbon skeleton; the local analysis identifies it as the principal alcohol function.",
      es:"El grafo contiene un grupo hidroxilo unido al esqueleto carbonado; el análisis local lo identifica como función alcohol principal."}
      :{en:"The carbon atoms form a single unbranched saturated chain, which supplies the hydrocarbon parent.",
        es:"Los átomos de carbono forman una sola cadena saturada sin ramificar, que proporciona el padre hidrocarbonado."}};
}

/** Render a complementary rationale only for a verified initial decision. */
export function initialDecisionRationale(decision: PedagogicalDecision, language: "en" | "es", existing?: string): string {
  const detail = decision.why?.[language] ?? decision.explanation[language];
  const displayRule=language==="es"?decision.rule.split("; ").map(part=>part.startsWith("Table ")?"Tabla "+part.slice(6):part).join("; "):decision.rule;
  const reference = `IUPAC ${displayRule}.`;
  if (existing?.includes(decision.rule)) return existing.trim();
  return existing?.trim() ? `${existing.trim()} ${reference}` : `${reference} ${detail}`;
}

export type RenderedPedagogicalStep = {
  title: string;
  explanation: string;
  advancedExplanation?: string;
  componentIds: string[];
  decisionIds: string[];
  primaryDecisionIds?: string[];
  semanticRole?: "parent" | "numbering";
};

export type PedagogicalCoverageDiagnostic = {
  name: string;
  chemicalStatus: "FULL" | "PARTIAL" | "UNVALIDATED";
  profile?: string;
  nameSource?: string;
  applicableDecisions: string[];
  availableDecisions: string[];
  explainedDecisions: string[];
  justifiedLocants: {decisionId: string; scope: string; locants: (number | string)[]}[];
  coveredNameFragments: { decisionId: string; fragments: string[] }[];
  unjustifiedComponents: { componentId: string; cause: "not-referenced-by-explained-decision" | "unexplained-name-component" | "insufficient-name-evidence" }[];
  causes: string[];
  inventory?: PedagogicalNameInventory;
  componentCoverage: {componentId: string; status: "explained" | "unexplained" | "insufficient-evidence"; decisionIds: string[]}[];
  primaryCompleteness?: { required: string[]; missing: string[] };
  writtenLocantAudit?: {start:number;end:number;text:string;scopes:string[];verified:boolean}[];
  coverage: "complete" | "partial" | "none" | "unverified";
};

/** Internal coverage report only. It describes pedagogical evidence and never
 * changes the independent chemical reconciliation state. */
export function auditPedagogicalCoverage(input: {
  name: string;
  profile?: string;
  nameSource?: string;
  limitations?: string[];
  inventory?: PedagogicalNameInventory;
  chemicalStatus: PedagogicalCoverageDiagnostic["chemicalStatus"];
  decisions: readonly PedagogicalDecision[];
  plan: readonly PedagogicalStepPlan[];
  steps: readonly RenderedPedagogicalStep[];
  componentIds: readonly string[];
}): PedagogicalCoverageDiagnostic {
  const explained = new Set(input.steps.filter(step=>step.explanation.trim() || step.advancedExplanation?.trim()).flatMap(step => step.decisionIds));
  // Family adapters emit only chemically applicable verified decisions. A
  // missing presentation step must remain visible to the audit.
  const applicable = new Set(input.decisions.map(d => d.id));
  const unexplainedDecisions = [...applicable].filter(id => !explained.has(id));
  const coveredComponents = new Set(input.steps.filter(s => s.decisionIds.some(id => applicable.has(id))).flatMap(step => step.componentIds));
  const unjustifiedComponents: PedagogicalCoverageDiagnostic["unjustifiedComponents"] = input.componentIds.filter(id => !coveredComponents.has(id))
    .map(componentId => ({ componentId, cause: "not-referenced-by-explained-decision" as const }));
  const causes = [
    ...(unexplainedDecisions.length ? [`unexplained-decisions:${unexplainedDecisions.join(",")}`] : []),
    ...(unjustifiedComponents.length ? [`unmapped-components:${unjustifiedComponents.map(item => item.componentId).join(",")}`] : []),
    ...(!applicable.size ? ["no-applicable-pedagogical-decisions"] : []),
    ...input.limitations ?? [],
    ...input.inventory?.limitations ?? [],
  ];
  const presented = input.decisions.filter(d => explained.has(d.id));
  const byId=new Map(input.decisions.map(d=>[d.id,d]));
  const supported=(id:string,visiting=new Set<string>()):boolean=>{
    const decision=byId.get(id);
    if(!decision || !explained.has(id) || decision.verification!=="verified" || visiting.has(id))return false;
    const next=new Set(visiting);next.add(id);
    return decision.dependsOn.every(dependency=>supported(dependency,next));
  };
  const unsupported=presented.filter(d=>!supported(d.id)).map(d=>d.id);
  if(unsupported.length)causes.push("unsatisfied-decision-dependencies:"+unsupported.join(","));
  const inventory = input.inventory;
  const validInventory = input.chemicalStatus === "FULL" && inventory?.name === input.name && !inventory.limitations.length && inventory.components.length > 0
    && new Set(inventory.components.map(c=>c.id)).size === inventory.components.length
    && inventory.components.every(c=>Number.isInteger(c.start) && Number.isInteger(c.end)
      && c.start >= 0 && c.end > c.start && c.end <= input.name.length && input.name.slice(c.start,c.end) === c.text
      && (c.aspect !== "locants" || c.text === c.locants.map(String).join(",")));
  const componentCoverage = (inventory?.components ?? []).map(component => {
    const decisionIds = presented.filter(decision => {
      const binding = decision.componentBindings?.find(binding => binding.id === component.id
        && binding.start === component.start && binding.end === component.end && binding.aspect === component.aspect
        && binding.numberingScope === component.numberingScope);
      if (inventory?.name !== input.name || !binding
        || component.start < 0 || component.end > input.name.length || component.end <= component.start
        || component.aspect === "locants" && component.text !== component.locants.map(String).join(",")
        || (decision.kind === "name-assembly") !== (component.aspect === "assembly")
        || component.aspect === "stem" && decision.kind !== "parent-stem"
        || component.aspect === "scope" && decision.kind !== "scope-composition"
        || !supported(decision.id) || !decision.evidenceSource.trim()
        || inventory!.name.slice(binding.start,binding.end) !== component.text
        || !component.atomIds.length || component.atomIds.some(id => !decision.atomIds.includes(id))) return false;
      if (component.aspect === "locants" && ((decision.numberingScope ?? "parent") !== component.numberingScope
        || component.locants.some(n => !decision.locants.some(locant => String(locant) === String(n))))) return false;
      return component.bondIds.every(([a,b]) => decision.bondIds.some(([x,y]) => a === x && b === y || a === y && b === x));
    }).map(d => d.id);
    return {componentId:component.id, status:component.evidence !== "available" ? "insufficient-evidence" as const
      : decisionIds.length ? "explained" as const : "unexplained" as const, decisionIds};
  });
  // Scan the active spelling independently of the inventory. An omitted
  // component must remain observable even when every produced unit is covered.
  // Descriptor numbers and isotope mass numbers have their own grammar.
  const atomNotation=[...input.name.matchAll(/\[\d*[A-Z][a-z]?(?:H\d*)?(?:[+-]\d*)?\]/g)]
    .map(m=>[m.index!,m.index!+m[0].length] as const);
  const writtenLocantAudit=[...input.name.matchAll(/\d+/g)].flatMap(match=>{
    const start=match.index!,end=start+match[0].length;
    const before=input.name.slice(0,start),after=input.name.slice(end);
    const stereo=/\((?:\d+[RSEZ],)*$/.test(before)&&/^[RSEZ](?:,|\))/.test(after);
    const isotope=atomNotation.some(([a,b])=>a<=start&&end<=b);
    const charge=/\($/.test(before)&&/^[+-]\)/.test(after);
    if(stereo||isotope||charge)return [];
    const units=(inventory?.components??[]).filter(c=>c.aspect==="locants"&&c.start<=start&&c.end>=end
      &&c.text.slice(start-c.start,end-c.start)===match[0]
      &&c.locants.some(n=>String(n)===match[0]));
    const verified=units.some(c=>componentCoverage.some(s=>s.componentId===c.id&&s.status==="explained"));
    return [{start,end,text:match[0],scopes:units.map(c=>c.numberingScope),verified}];
  });
  const missingWritten=writtenLocantAudit.filter(token=>!token.verified);
  if(missingWritten.length)causes.push("unverified-written-locants:"+missingWritten.map(t=>t.start).join(","));
  // An assembly assertion cannot cover unexplained constituents.
  for (const component of inventory?.components.filter(c=>c.aspect==="assembly") ?? []) {
    const state = componentCoverage.find(c=>c.componentId===component.id)!;
    if (state.status === "explained" && component.dependsOn.some(id=>componentCoverage.find(c=>c.componentId===id)?.status !== "explained")) {
      state.status = "unexplained";
      state.decisionIds = [];
    }
  }
  // Primary completeness is scoped to the actual reconciled inventory.
  // Technical evidence may establish a component without teaching it in
  // the primary sequence.
  const hasPrimaryMetadata=input.steps.some(step=>step.primaryDecisionIds!==undefined);
  const primaryIds=new Set(input.steps.flatMap(step=>step.primaryDecisionIds??[]));
  const primaryRequired=(inventory?.components??[]).filter(c=>c.evidence==="available" && c.role!=="scope-composition");
  const primaryMissing=primaryRequired.filter(c=>{
    const state=componentCoverage.find(item=>item.componentId===c.id);
    return !state?.decisionIds.some(id=>primaryIds.has(id));
  }).map(c=>c.id);
  const primaryCompleteness=hasPrimaryMetadata?{required:primaryRequired.map(c=>c.id),missing:primaryMissing}:undefined;
  if(hasPrimaryMetadata && primaryMissing.length) causes.push("primary-components-unexplained:"+primaryMissing.join(","));
  const pending = componentCoverage.filter(c => c.status !== "explained");
  for (const component of pending) if (!unjustifiedComponents.some(c=>c.componentId===component.componentId))
    unjustifiedComponents.push({componentId:component.componentId,cause:component.status === "insufficient-evidence"
      ? "insufficient-name-evidence" : "unexplained-name-component"});
  if (pending.length) causes.push("pending-name-components:"+pending.map(c=>c.componentId).join(","));
  if (presented.length && !validInventory) causes.push("unverified-name-decomposition");
  const coverage = input.chemicalStatus === "UNVALIDATED" ? "unverified" : !presented.length ? "none" : !validInventory ? "unverified" : causes.length ? "partial" : "complete";
  return { name: input.name, chemicalStatus: input.chemicalStatus, profile: input.profile, nameSource: input.nameSource,
    applicableDecisions: [...applicable],
    availableDecisions: input.decisions.map(decision => decision.id),
    explainedDecisions: presented.map(d => d.id),
    justifiedLocants: presented.filter(d => d.kind === "attachment-locants" || d.kind === "conventional-numbering")
      .map(d => ({decisionId: d.id, scope: d.numberingScope ?? "parent", locants: d.locants})),
    coveredNameFragments: presented.map(d => ({ decisionId: d.id,
      fragments: inventory?.components.filter(c => componentCoverage.some(status => status.componentId === c.id
        && status.status === "explained" && status.decisionIds.includes(d.id))).map(c=>c.text) ?? [] })),
    inventory, componentCoverage, unjustifiedComponents, causes, writtenLocantAudit, ...(primaryCompleteness?{primaryCompleteness}:{}), coverage };
}

/** Order existing presentation groups by the dependencies of their decisions.
 * A dependency cycle or a missing prerequisite makes the affected group and its
 * dependents unavailable, while unrelated groups can still be presented. */
export function orderPedagogicalPlan(decisions: readonly PedagogicalDecision[],
  plan: readonly PedagogicalStepPlan[]): PedagogicalStepPlan[] {
  const byId = new Map(decisions.map(decision => [decision.id, decision]));
  const groups = plan.map(step => ({...step, decisionIds: [...step.decisionIds],
    detailDecisionIds: [...step.detailDecisionIds ?? []], componentIds: [...step.componentIds]}));
  const invalid = new Set<number>();
  groups.forEach((group,index) => {
    const declared = [...group.decisionIds,...group.detailDecisionIds].filter(id => byId.has(id));
    const available = new Set(declared.filter(id => byId.get(id)!.explanation.en.trim()
      && byId.get(id)!.explanation.es.trim()));
    let removed = true;
    while (removed) {
      removed = false;
      for (const id of [...available]) if (byId.get(id)!.dependsOn.some(dep => declared.includes(dep) && !available.has(dep))) {
        available.delete(id);
        removed = true;
      }
    }
    const ids = declared.filter(id => available.has(id));
    if (!group.decisionIds.some(id => available.has(id))) { invalid.add(index); return; }
    const remaining = new Set(ids), sorted: string[] = [];
    while (remaining.size) {
      const next = ids.find(id => remaining.has(id)
        && byId.get(id)!.dependsOn.every(dep => !remaining.has(dep)));
      if (!next) { invalid.add(index); return; }
      sorted.push(next);
      remaining.delete(next);
    }
    const main = new Set(group.decisionIds);
    let changed = true;
    while (changed) {
      changed = false;
      for (const id of [...main]) for (const dependency of byId.get(id)?.dependsOn ?? []) {
        if (group.detailDecisionIds.includes(dependency) && !main.has(dependency)) {
          main.add(dependency);
          changed = true;
        }
      }
    }
    group.decisionIds = sorted.filter(id => main.has(id));
    group.detailDecisionIds = sorted.filter(id => !main.has(id));
  });
  const owner = new Map<string, number>();
  const duplicate = new Set<string>();
  groups.forEach((step,index) => [...step.decisionIds,...step.detailDecisionIds].forEach(id => {
    if (owner.has(id) && owner.get(id) !== index) duplicate.add(id);
    else owner.set(id,index);
  }));
  const pending = groups.map((step,index) => ({step,index}));
  const completed = new Set<number>();
  const ordered: PedagogicalStepPlan[] = [];
  while (pending.length) {
    const next = pending.findIndex(({step,index}) => !invalid.has(index) && [...step.decisionIds,...step.detailDecisionIds].every(id => {
      const decision = byId.get(id);
      return !decision || !duplicate.has(id) && decision.dependsOn.every(dependency => {
        const prerequisite = owner.get(dependency);
        const evidence = byId.get(dependency);
        return Boolean(evidence?.explanation.en.trim() && evidence.explanation.es.trim())
          && !duplicate.has(dependency)
          && (prerequisite === undefined || prerequisite === index || completed.has(prerequisite));
      });
    }));
    if (next < 0) break;
    const [{step,index}] = pending.splice(next,1);
    ordered.push(step);
    completed.add(index);
  }
  return ordered;
}

/** Common projection used by every family adapter. It only combines verified
 * decisions; chemistry and status validation remain in their own grammars. */
export function renderPedagogicalDecisionPlan(decisions: readonly PedagogicalDecision[],
  plan: readonly PedagogicalStepPlan[], language: "en" | "es"): RenderedPedagogicalStep[] {
  const byId = new Map(decisions.map(decision => [decision.id, decision]));
  const ordered=orderPedagogicalPlan(decisions, plan);
  const optional=new Map<string,string[]>();
  const merged=new Map<string,{ids:string[];components:string[]}>();
  const primary=ordered.filter((step,index)=>{
    const selected=step.decisionIds.map(id=>byId.get(id));
    // A tied criterion is evidence about a comparison, not a reason to
    // suppress a consequential comparison elsewhere in the same scope.
    const secondary=selected.length>0 && selected.every(d=>d?.kind==="numbering-orientation"
      && d.result!=="criterion-decisive"
      && !d.nameFragments.length && !d.componentBindings?.length
      && (d.numberingPresentation==="equivalent" || d.numberingPresentation==="criterion-evidence"
        || !d.numberingPresentation && d.result==="criterion-tie"));
    if(index && secondary) {
      const scope=selected[0]?.numberingScope;
      const parent=ordered.slice(0,index).reverse().find(s=>s.decisionIds.some(id=>{
        const d=byId.get(id);
        return d && (d.kind==="parent-selection"||d.kind==="parent-recognition"||d.kind==="ring-system-recognition")
          && (!scope || !d.numberingScope || d.numberingScope===scope);
      }));
      if(parent) {
        optional.set(parent.id,[...optional.get(parent.id)??[],...selected.map(d=>d!.explanation[language])]);
        const prior=merged.get(parent.id)??{ids:[],components:[]};
        merged.set(parent.id,{ids:[...prior.ids,...step.decisionIds,...step.detailDecisionIds??[]],
          components:[...prior.components,...step.componentIds]});
        return false;
      }
    }
    return true;
  });
  return primary.flatMap(step => {
    const selected = step.decisionIds.map(id => byId.get(id)).filter((item): item is PedagogicalDecision => Boolean(item?.explanation[language]?.trim()));
    const essentialKinds = new Set<PedagogicalDecisionKind>(["parent-stem","scope-composition","functional-priority",
      "subordinate-functional-group","functional-multiplicity","attachment-locants","unsaturation",
      "parent-hydrogenation","absolute-stereochemistry","relative-stereochemistry","conventional-numbering","name-assembly"]);
    const essential=(step.detailDecisionIds??[]).map(id=>byId.get(id)).filter((d):d is PedagogicalDecision=>
      Boolean(d && essentialKinds.has(d.kind) && (d.componentBindings?.length || d.nameFragments.length
        || d.kind==="parent-stem" || d.kind==="conventional-numbering")));
    const primaryText=(item:PedagogicalDecision)=>{
      if(item.kind==="parent-stem" && item.result)
        return language==="en"?`The written parent stem is ${item.result}-.`:`El tema escrito de la estructura principal es ${item.result}-.`;
      if((item.kind==="attachment-locants" || item.kind==="conventional-numbering") && item.locants.length)
        return language==="en"?`The relevant positions in this numbering scope are ${item.locants.join(", ")}.`
          :`Las posiciones relevantes en este ámbito de numeración son ${item.locants.join(", ")}.`;
      return item.explanation[language];
    };
    const explanation = [...selected.map(item=>item.explanation[language]),...essential.map(primaryText)].filter(Boolean).join(" ");
    if (!explanation) return [];
    const details = (step.detailDecisionIds ?? []).map(id => byId.get(id)).filter((item): item is PedagogicalDecision => Boolean(item?.explanation[language]?.trim() && !essential.includes(item)));
    const promotedDetails = (plan.find(original => original.id === step.id)?.detailDecisionIds ?? [])
      .map(id => byId.get(id)).filter((item): item is PedagogicalDecision => Boolean(item && selected.includes(item)));
    const advancedExplanation = [...[...selected,...essential].map(item => item.why?.[language]),
      ...essential.filter(item=>primaryText(item)!==item.explanation[language]).map(item=>item.explanation[language]), ...[...promotedDetails,...details].map(item => item.id === "initial.normative" ? initialDecisionRationale(item,language) : item.explanation[language]), ...optional.get(step.id)??[]].filter(Boolean).join(" ");
    const semanticRole = [...selected,...details].some(item=>item.kind==="parent-selection"||item.kind==="parent-recognition"||item.kind==="ring-system-recognition")
      ? "parent" as const
      : [...selected,...details].some(item=>item.kind==="numbering-orientation"||item.kind==="conventional-numbering"||item.kind==="attachment-locants")
        ? "numbering" as const : undefined;
    return [{ primaryDecisionIds:[...selected,...essential].map(d=>d.id), title: step.title[language], explanation, ...(advancedExplanation ? { advancedExplanation } : {}),
      componentIds: [...new Set([...step.componentIds,...merged.get(step.id)?.components??[]])], decisionIds: [...new Set([...selected, ...essential, ...details].map(item => item.id).concat(merged.get(step.id)?.ids??[]))], ...(semanticRole?{semanticRole}:{}) }];
  });
}
