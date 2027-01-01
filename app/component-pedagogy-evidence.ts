import type { AppLanguage } from "./i18n.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";
import type { PedagogicalNameInventory } from "./pedagogical-name-inventory.ts";
import { nameComponentBinding, repeatedAlkylBranchEvidence } from "./pedagogical-name-inventory.ts";
import type { ValidatedNameDerivation } from "./validated-name-derivation.ts";
import type { PriorityReasoningStep } from "./reasoning-derivation-adapter.ts";
import { classifyRegion } from "./substituent-composition-pedagogy.ts";

/** Terminology for an already established N-substitution context. */
export function nSubstitutionTerminology(group:"amine"|"amide") {
  return group==="amide"
    ? {en:"amide nitrogen",es:"nitrógeno de la amida"}
    : {en:"amine nitrogen",es:"nitrógeno de la amina"};
}

/** Connect local parent substituents to the same structural evidence used by
 * the structural route; require exact atom sets and parent locants. */
export function applyLocalDerivedMultiplicity(input:{derivation:import("./structural-derivation.ts").StructuralDerivation;
  graph:import("./name-to-molecule.ts").GeneratedMolecule;step:PriorityReasoningStep;
  substituents:readonly {locant:number;atomIds:readonly number[]}[];numberedAtoms:ReadonlyMap<number,number>;
  language:AppLanguage;profile?:"blue-book-2013"|"iupac-1979-legacy"}):PedagogicalDecision[]{
  if(input.profile!=="blue-book-2013")return [];
  const eligible=input.derivation.components.flatMap(component=>{
    const local=component.nomenclature;if(!local)return [];
    const groups=new Map<string,typeof local.substituents>();
    for(const item of local.substituents)groups.set(item.name,[...groups.get(item.name)??[],item]);
    const matched=[...groups.values()].filter(items=>items.length>=2&&items.every(item=>{
      const mapped=local.numbering.find(([,locant])=>locant===item.position);
      return mapped&&input.numberedAtoms.get(mapped[0])===item.position&&input.substituents.some(sub=>sub.locant===item.position
        &&sub.atomIds.length===item.atomIds.length&&item.atomIds.every(id=>sub.atomIds.includes(id)));
    })).flat();
    return matched.length?[{...component,nomenclature:{...local,substituents:matched}}]:[];
  });
  if(eligible.length!==1)return [];
  const projected:PriorityReasoningStep={...input.step,componentIds:[eligible[0]!.id],decisionIds:[...input.step.decisionIds??[]]};
  const decisions=structuralDerivedMultiplicityDecisions({...input.derivation,components:eligible},input.graph,[projected],input.language,input.profile);
  if(decisions.length){input.step.advancedExplanation=projected.advancedExplanation;input.step.decisionIds=projected.decisionIds;}
  return decisions;
}

/** Local repeated rooted carbon trees, with verified attachment and a
 * graph-derived compound class, can justify a derived multiplier. */
export function structuralDerivedMultiplicityDecisions(derivation:import("./structural-derivation.ts").StructuralDerivation,
  graph:import("./name-to-molecule.ts").GeneratedMolecule,steps:PriorityReasoningStep[],language:AppLanguage,
  profile?:"blue-book-2013"|"iupac-1979-legacy"):PedagogicalDecision[]{
  if(profile!=="blue-book-2013")return [];
  const decisions:PedagogicalDecision[]=[];
  for(const component of derivation.components){
    const local=component.nomenclature,step=steps.find(s=>s.componentIds.includes(component.id));
    if(!local||!step)continue;
    const groups=new Map<string,typeof local.substituents>();
    for(const item of local.substituents)groups.set(item.name,[...groups.get(item.name)??[],item]);
    for(const [name,items] of groups){
      const prefix=({2:"bis",3:"tris",4:"tetrakis"} as Record<number,string>)[items.length];
      if(!prefix||!local.name.includes(`${prefix}(${name})`))continue;
      const used=new Set<number>(),signatures:string[]=[],bonds:[number,number][]=[],atoms:number[]=[];
      let valid=true;
      for(const item of items){
        const set=new Set(item.atomIds),boundary=item.bondIds.filter(([a,b])=>set.has(a)!==set.has(b));
        if(set.size!==item.atomIds.length||item.atomIds.some(id=>used.has(id))||boundary.length!==1){valid=false;break;}
        const [a,b]=boundary[0]!,root=set.has(a)?a:b,anchor=set.has(a)?b:a;
        if(!local.numbering.some(([id,n])=>id===anchor&&n===item.position)
          ||classifyRegion(graph,item.atomIds,boundary)!=="compound") {valid=false;break;}
        const internal=graph.bonds.filter(([x,y])=>set.has(x)&&set.has(y));
        if(internal.length!==set.size-1||item.atomIds.some(id=>graph.atoms.find(atom=>atom.id===id)?.element!=="C")
          ||item.bondIds.some(([x,y])=>!graph.bonds.some(([u,v])=>x===u&&y===v||x===v&&y===u))){valid=false;break;}
        const sig=(id:number,prev:number|undefined):string=>`C(${internal.flatMap(([x,y,order])=>x===id&&y!==prev?[`${order??1}:${sig(y,id)}`]:y===id&&x!==prev?[`${order??1}:${sig(x,id)}`]:[]).sort().join(",")})`;
        signatures.push(sig(root,undefined));item.atomIds.forEach(id=>used.add(id));atoms.push(...item.atomIds,anchor);bonds.push(...item.bondIds);
      }
      if(!valid||new Set(signatures).size!==1)continue;
      const id=`structural-multiplier.${component.id}.${prefix}`;
      const decision:PedagogicalDecision={id,kind:"functional-multiplicity",family:"verified-repeated-compound-substituents",
        rule:"P-14.2.2",evidenceSource:"equivalent rooted carbon trees, independently mapped ring attachments and local name",
        atomIds:[...new Set(atoms)],bondIds:bonds,locants:items.map(item=>item.position),numberingScope:component.id,
        result:prefix,nameFragments:[prefix,name],dependsOn:[],verification:"verified",
        explanation:{en:`${prefix}- counts ${items.length} complete ${name} groups; the internal locants belong to each group.`,
          es:`${prefix}- cuenta ${items.length} grupos completos de ${items[0]!.nameEs}; los localizadores internos pertenecen a cada grupo.`},
        why:{en:"Derived multiplicative prefixes denote compound or complex groups.",es:"Los multiplicadores derivados indican grupos compuestos o complejos."}};
      decisions.push(decision);(step.decisionIds??=[]).push(id);
      const rationale=step.advancedExplanation?.includes("P-14.2.2")?"":`IUPAC P-14.2.2. ${decision.why?.[language]??""}`;
      step.advancedExplanation=[step.advancedExplanation,decision.explanation[language],rationale].filter(Boolean).join(" ");
    }
  }
  return decisions;
}

/** Common molecular evidence for a basic halo multiplier in a complete
 * name component or an independently named structural fragment. */
export function sharedHalogenCount(graph:import("./name-to-molecule.ts").GeneratedMolecule,
  atomIds:readonly number[],bonds:readonly (readonly [number,number])[],count:number) {
  if(!count||atomIds.length!==count||new Set(atomIds).size!==count||bonds.length!==count)return;
  const elements=atomIds.map(id=>graph.atoms.find(atom=>atom.id===id)?.element);
  const element=elements[0];
  if(!element||!["F","Cl","Br","I"].includes(element)||elements.some(e=>e!==element))return;
  const centers=graph.atoms.filter(atom=>atom.element==="C"&&atomIds.every(halogen=>
    bonds.some(([a,b])=>a===atom.id&&b===halogen||b===atom.id&&a===halogen)));
  if(centers.length!==1||bonds.some(([a,b])=>!graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)))return;
  return {center:centers[0]!.id,element};
}

function appendMultiplicityRationale(step:PriorityReasoningStep, explanation:string,language:AppLanguage,profile?:string) {
  const reference=profile==="blue-book-2013"&&!step.advancedExplanation?.includes("P-14.2.1")
    ?(language==="en"?"IUPAC P-14.2.1: basic multiplicative prefixes denote simple features.":"IUPAC P-14.2.1: los multiplicadores básicos indican elementos simples."):"";
  step.advancedExplanation=[step.advancedExplanation,explanation,reference].filter(Boolean).join(" ");
}

/** Adds structural multiplicity and rooted internal-locant decisions to an
 * existing component step without creating another presentation stage. */
export function repeatedAlkylMultiplicityDecisions(derivation:ValidatedNameDerivation,inventory:PedagogicalNameInventory,
  steps:PriorityReasoningStep[],language:AppLanguage,graph:import("./name-to-molecule.ts").GeneratedMolecule,
  profile?:"blue-book-2013"|"iupac-1979-legacy"):PedagogicalDecision[]{
  const decisions:PedagogicalDecision[]=[];
  const numberingTitle=language==="en"?"Numbering":"Numeración";
  for(const source of derivation.components){
    const repeated=repeatedAlkylBranchEvidence(source,derivation,graph);if(!repeated)continue;
    const multiplier=inventory.components.find(component=>component.id===source.id+".multiplier"
      &&component.aspect==="multiplicity"&&component.text===repeated.prefix);
    const target=steps.find(step=>step.componentIds.includes(source.id)&&step.title!==numberingTitle);
    if(!multiplier||!target?.explanation.trim())continue;
    const english=({methyl:"methyl",metil:"methyl",ethyl:"ethyl",etil:"ethyl",propyl:"propyl",propil:"propyl",
      butyl:"butyl",butil:"butyl",pentyl:"pentyl",pentil:"pentyl",hexyl:"hexyl",hexil:"hexyl"} as Record<string,string>)[repeated.alkyl]!;
    const spanish=({methyl:"metilo",metil:"metilo",ethyl:"etilo",etil:"etilo",propyl:"propilo",propil:"propilo",
      butyl:"butilo",butil:"butilo",pentyl:"pentilo",pentil:"pentilo",hexyl:"hexilo",hexil:"hexilo"} as Record<string,string>)[repeated.alkyl]!;
    const anchors=[...new Set(repeated.branches.map(branch=>branch.anchorAtomId))];
    const sameCenter=anchors.length===1,locantsText=repeated.locants.join(", ");
    const centerElement=graph.atoms.find(atom=>atom.id===anchors[0])?.element;
    const attachmentEn=centerElement==="N"?"the same nitrogen atom":"the same attachment atom";
    const attachmentEs=centerElement==="N"?"este mismo átomo de nitrógeno":"este mismo átomo de unión";
    const hasInternalRingLocants=repeated.locants.length>0;
    const id="component-multiplier."+source.id;
    const decision:PedagogicalDecision={id,kind:"functional-multiplicity",family:"verified-equivalent-alkyl-branches",
      rule:profile==="blue-book-2013"?"P-14.2.1":"multiplier-counts-equivalent-rooted-alkyl-branches",
      evidenceSource:"exact multiplier interval, separate rooted carbon branches, equivalent branch graphs and verified attachment bonds",
      atomIds:[...new Set([...repeated.atomIds,...anchors,...repeated.locantAtomIds])],
      bondIds:[...new Map([...repeated.bondIds,...repeated.locantBondIds].map(([a,b])=>[`${Math.min(a,b)}:${Math.max(a,b)}`,[a,b] as [number,number]])).values()],
      locants:repeated.locants,numberingScope:repeated.scope,result:repeated.prefix,nameFragments:[],
      componentBindings:[nameComponentBinding(multiplier)],dependsOn:["component."+source.id],verification:"verified",
      explanation:{en:sameCenter
        ?`The multiplier ${repeated.prefix}- counts ${repeated.count} equivalent ${english} branches. The graph shows separate rooted branches, each with its own bond to ${attachmentEn}.`
        :`The multiplier ${repeated.prefix}- counts ${repeated.count} equivalent ${english} branches${hasInternalRingLocants?`, one at each of positions ${locantsText} of the attached ring`:" at separate positions"}. Each branch has its own attachment bond.`,
        es:sameCenter
          ?`El multiplicador ${repeated.prefix}- cuenta ${repeated.count} ramas equivalentes de ${spanish}. El grafo muestra ramas enraizadas distintas, cada una con su propio enlace a ${attachmentEs}.`
          :`El multiplicador ${repeated.prefix}- cuenta ${repeated.count} ramas equivalentes de ${spanish}${hasInternalRingLocants?`, una en cada una de las posiciones ${locantsText} del anillo`:" en posiciones distintas"}. Cada rama tiene su propio enlace de unión.`}};
    decisions.push(decision);(target.decisionIds??=[]).push(id);
    appendMultiplicityRationale(target,decision.explanation[language],language,profile);
    if(!repeated.locants.length)continue;
    const locantId=repeated.locantComponent?repeated.locantComponent.id+".rooted-locants":source.id+".locants";
    const expectedLocants=inventory.components.find(component=>component.id===locantId&&component.aspect==="locants"
      &&component.numberingScope===repeated.scope&&component.locants.length===repeated.locants.length
      &&component.locants.every((value,index)=>value===repeated.locants[index]));
    if(!expectedLocants)continue;
    const locantDecision:PedagogicalDecision={id:"component-internal-locants."+source.id,kind:"attachment-locants",
      family:"rooted-substituent-ring-numbering",rule:"internal-locants-count-from-substituent-attachment",
      evidenceSource:"exact locant token, six-carbon ring cycle, attachment bond and mapped ring paths",
      atomIds:[...repeated.locantAtomIds],bondIds:repeated.locantBondIds,locants:repeated.locants,
      numberingScope:repeated.scope,result:repeated.locants.join(","),nameFragments:[],
      componentBindings:[nameComponentBinding(expectedLocants)],dependsOn:[id],verification:"verified",
      explanation:{en:`Starting at ring C1, the carbon bonded to the enclosing substituent, internal locants ${locantsText} identify the mapped ring positions. They are separate from parent-level locants.`,
        es:`Desde el C1 del anillo, unido al sustituyente que lo contiene, los localizadores internos ${locantsText} identifican las posiciones del anillo. Son distintos de los localizadores del padre.`}};
    decisions.push(locantDecision);(target.decisionIds??=[]).push(locantDecision.id);
    target.advancedExplanation=[target.advancedExplanation,locantDecision.explanation[language]].filter(Boolean).join(" ");
  }
  return decisions;
}

/** Lift existing visible component explanations into explicit provenance.
 * A numeric control alone supplies no identity explanation. */
export function presentedComponentDecisions(derivation: ValidatedNameDerivation, inventory: PedagogicalNameInventory,
  steps: PriorityReasoningStep[], language: AppLanguage, graph?: import("./name-to-molecule.ts").GeneratedMolecule,
  profile?:"blue-book-2013"|"iupac-1979-legacy"): PedagogicalDecision[] {
  const decisions: PedagogicalDecision[] = [];
  const numberingTitle = language === "en" ? "Numbering" : "Numeración";
  for (const component of derivation.components) {
    const step = steps.find(s=>s.componentIds.includes(component.id) && !s.alphabeticalOrder && s.title !== numberingTitle);
    if (!step?.explanation.trim()) continue;
    const entry = inventory.components.find(c=>c.id===component.id && c.aspect==="identity");
    const id = "component."+component.id;
    decisions.push({id,kind:component.role === "parent" ? "parent-selection"
      : component.role === "suffix" ? "functional-priority" : "substituent-recognition",
      family:"mapped-components",rule:"presented-reconciled-component",evidenceSource:"reconciled component and visible semantic step",
      atomIds:component.atomIds,bondIds:component.bondIds,locants:component.numbering.map(([,n])=>n),
      numberingScope:entry?.numberingScope ?? "parent",result:component.text,
      explanation:{en:language==="en"?step.explanation:"",es:language==="es"?step.explanation:""},
      nameFragments:[],componentBindings:entry?inventory.components.filter(c=>c.id===entry.id
        ||c.aspect==="identity"&&c.dependsOn.includes(component.id)).map(nameComponentBinding):[],dependsOn:[],verification:"verified"});
    (step.decisionIds ??= []).push(id);
  }
  // Heteroatom locants are justified from both the functional nitrogen and
  // each verified N–substituent bond. The nitrogen is not borrowed from an
  // unrelated heterocycle or inferred from the written letter alone.
  const nGroups = derivation.components.filter(c=>c.locant==="N" && c.role==="substituent" && (c.parentId ?? "parent")==="parent");
  const suffix = derivation.components.find(c=>c.role==="suffix");
  const parent = derivation.components.find(c=>c.id==="parent");
  const graphNitrogen = graph && suffix && parent ? suffix.atomIds.find(id=>graph.atoms.find(atom=>atom.id===id)?.element==="N"
    && !parent.numbering.some(([mapped])=>mapped===id)) : undefined;
  if (nGroups.length && graphNitrogen !== undefined && inventory.components.some(c=>c.id==="suffix")) {
    const expected = nGroups.flatMap(group=>inventory.components.filter(c=>(c.id===group.id+".locants" || c.id===group.id+".attachment-locant")
      && c.numberingScope==="parent" && c.locants.length>0 && c.locants.every(locant=>locant==="N")));
    const substituentAtoms = [...new Set(nGroups.flatMap(group=>group.atomIds.filter(id=>id!==graphNitrogen)))];
    const bonds = nGroups.flatMap(group=>group.attachmentBonds ?? group.bondIds);
    const validBonds = bonds.filter(([a,b])=>a===graphNitrogen && substituentAtoms.includes(b)
      || b===graphNitrogen && substituentAtoms.includes(a));
    const expectedAttachments=expected.reduce((total,c)=>total+c.locants.length,0);
    if (expected.length && expectedAttachments>0 && validBonds.length===expectedAttachments) {
      const id="heteroatom.locants."+nGroups.map(c=>c.id).join("+");
      const terminology=nSubstitutionTerminology(derivation.principalGroup==="amide"?"amide":"amine");
      const heteroatom=terminology.en;
      const decision: PedagogicalDecision = {id,kind:"attachment-locants",family:"verified-amine-n-substitution",
        rule:"N-locant-identifies-substituent-bonded-to-functional-amine-nitrogen",
        evidenceSource:"reconciled amine suffix nitrogen, unnumbered parent boundary and mapped N–substituent bonds",
        atomIds:[graphNitrogen,...substituentAtoms],bondIds:validBonds,locants:expected.flatMap(c=>c.locants),numberingScope:"parent",
        result:expected.map(c=>c.text).join(","),nameFragments:[],componentBindings:expected.map(nameComponentBinding),
        dependsOn:["component.suffix",...nGroups.map(c=>"component."+c.id)],verification:"verified",
        explanation:{en:`${nGroups.map(c=>c.text.replace(/^N(?:,N)*-/,"")).join(" and ")} is directly bonded to the ${heteroatom}. The mapped N–substituent bond identifies that atom as the suffix-bearing ${derivation.principalGroup}; it has no numeric locant in the parent map, so the name uses ${expected.map(c=>c.text).join(" and ")} instead of a carbon locant.`,
          es:`Los sustituyentes indicados por ${expected.map(c=>c.text).join(" y ")} se unen directamente al ${terminology.es}. El enlace verificado identifica el heteroátomo funcional, que no tiene localizador numérico en el mapa de la estructura principal.`}};
      decisions.push(decision);
      const target=steps.find(s=>s.componentIds.some(c=>nGroups.some(g=>g.id===c)) && s.title!==numberingTitle);
      if(target){(target.decisionIds??=[]).push(id);target.advancedExplanation=[target.advancedExplanation,decision.explanation[language]].filter(Boolean).join(" ");}
    }
  }
  if(graph)decisions.push(...repeatedAlkylMultiplicityDecisions(derivation,inventory,steps,language,graph,profile));
  // Reconciled occurrence components map each complete nitro group and its
  // separate parent bond. Their shared written multiplier counts groups, not
  // the oxygen atoms inside each occurrence.
  if(graph&&profile==="blue-book-2013")for(const entry of inventory.components.filter(c=>c.aspect==="multiplicity"&&c.evidence==="available")){
    const count=({di:2,tri:3,tetra:4} as Record<string,number>)[entry.text];
    const owner=derivation.components.find(c=>entry.dependsOn.includes(c.id));
    const occurrences=owner&&derivation.components.filter(c=>c.parentId===owner.id&&c.role==="substituent");
    const parent=derivation.components.find(c=>c.id===owner?.parentId);
    if(!count||!owner||!parent||!occurrences||occurrences.length!==count)continue;
    const seen=new Set<number>(),edges=new Set(graph.bonds.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`));
    const matches=occurrences.every(c=>{
      if(c.atomIds.length!==3||c.atomIds.some(id=>seen.has(id)))return false;
      c.atomIds.forEach(id=>seen.add(id));
      const n=c.atomIds.find(id=>graph.atoms.find(atom=>atom.id===id)?.element==="N");
      const oxygens=c.atomIds.filter(id=>graph.atoms.find(atom=>atom.id===id)?.element==="O");
      if(n===undefined||oxygens.length!==2)return false;
      const graphHas=(a:number,b:number)=>edges.has(`${Math.min(a,b)}:${Math.max(a,b)}`);
      const orders=oxygens.map(o=>graph.bonds.find(([a,b])=>a===n&&b===o||a===o&&b===n)?.[2]??1).sort();
      if(orders[0]!==1||orders[1]!==2)return false;
      return oxygens.every(o=>graphHas(n,o)&&c.bondIds.some(([a,b])=>a===n&&b===o||a===o&&b===n))
        &&c.bondIds.filter(([a,b])=>a===n&&parent.atomIds.includes(b)||b===n&&parent.atomIds.includes(a))
          .filter(([a,b])=>graphHas(a,b)).length===1;
    });
    if(!matches||seen.size!==owner.atomIds.length||owner.atomIds.some(id=>!seen.has(id)))continue;
    const target=steps.find(step=>step.componentIds.includes(owner.id)&&step.semanticRole==="substituent-composition")
      ??steps.find(step=>step.componentIds.includes(owner.id)&&step.title!==numberingTitle);
    if(!target)continue;
    const decision:PedagogicalDecision={id:`component-multiplier.${owner.id}`,kind:"functional-multiplicity",
      family:"verified-independent-nitro-groups",rule:"P-14.2.1",evidenceSource:"separate mapped nitro occurrences and parent attachment bonds",
      atomIds:[...new Set([...entry.atomIds,...occurrences.flatMap(c=>c.bondIds.flat())])],bondIds:owner.bondIds,
      locants:entry.locants,numberingScope:entry.numberingScope,result:entry.text,nameFragments:[entry.text],
      componentBindings:[nameComponentBinding(entry)],dependsOn:[`component.${owner.id}`],verification:"verified",
      explanation:{en:`The multiplier ${entry.text}- counts ${count} separately attached nitro groups.`,
        es:`El multiplicador ${entry.text}- cuenta ${count} grupos nitro unidos por separado.`}};
    decisions.push(decision);(target.decisionIds??=[]).push(decision.id);
    const detail=language==="en"?"Each counted nitro group has its own attachment to the parent.":"Cada grupo nitro contado tiene su propia unión al padre.";
    appendMultiplicityRationale(target,detail,language,profile);
  }
  // Count a halogen multiplier only when distinct halogen atoms share one
  // verified carbon attachment. This covers internal halo prefixes such as
  // trifluoromethyl without treating a text prefix as structural evidence.
  const multiplierCounts: Record<string,number>={di:2,tri:3,tetra:4};
  for (const expected of inventory.components.filter(c=>c.aspect==="multiplicity" && c.id.endsWith(".multiplier"))) {
    const count=multiplierCounts[expected.text];
    const parent=expected.id.replace(/\.multiplier$/, "");
    const nGroup=derivation.components.find(c=>c.id===parent && c.locant==="N" && c.role==="substituent"
      && (c.parentId??"parent")==="parent");
    const nSuffix=derivation.components.find(c=>c.role==="suffix");
    const suffixNitrogens=graph&&nSuffix?nSuffix.atomIds.filter(atomId=>graph.atoms.find(atom=>atom.id===atomId)?.element==="N"
      && !derivation.components.find(c=>c.id==="parent")?.numbering.some(([mapped])=>mapped===atomId)):[];
    if(graph && nGroup && nSuffix && expected.numberingScope==="parent" && expected.locants.length===count
      && expected.locants.every(locant=>locant==="N") && expected.atomIds.length>=count) {
      const branchAtoms=new Set(expected.atomIds);
      const bonds=nGroup.attachmentBonds??nGroup.bondIds;
      const centers=[...new Set(bonds.flatMap(([a,b])=>branchAtoms.has(a)&&!branchAtoms.has(b)?[b]
        :branchAtoms.has(b)&&!branchAtoms.has(a)?[a]:[]))];
      const nitrogen=centers.length===1?suffixNitrogens.find(id=>id===centers[0]):undefined;
      const attachments=bonds.filter(([a,b])=>a===nitrogen&&branchAtoms.has(b)||b===nitrogen&&branchAtoms.has(a));
      const roots=attachments.map(([a,b])=>a===nitrogen?b:a);
      const remaining=new Set(branchAtoms),groups:number[][]=[];
      while(remaining.size){const seed=remaining.values().next().value as number;remaining.delete(seed);const group=[seed],queue=[seed];
        while(queue.length){const current=queue.pop()!;for(const [a,b] of graph.bonds){const next=a===current?b:b===current?a:undefined;
          if(next!==undefined&&remaining.has(next)){remaining.delete(next);group.push(next);queue.push(next);}}}groups.push(group);}
      const target=steps.find(s=>s.componentIds.includes(parent)&&s.title!==numberingTitle);
      const rootText=/^N(?:,N)*-(?:(?:di|tri|tetra))?(.+)$/.exec(nGroup.text)?.[1]??"substituent";
      if(nitrogen!==undefined && roots.length===count && new Set(roots).size===count && groups.length===count
        && roots.every(root=>groups.filter(group=>group.includes(root)).length===1)
        && attachments.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)) && target?.explanation.trim()) {
        const id="component-multiplier."+parent;
        const decision:PedagogicalDecision={id,kind:"functional-multiplicity",family:"verified-nitrogen-substituent-multiplicity",
          rule:"multiplier-counts-distinct-branches-attached-to-functional-nitrogen",
          evidenceSource:"exact multiplier interval, repeated N locants, distinct branch components and verified C–N bonds",
          atomIds:[nitrogen,...expected.atomIds],bondIds:attachments,locants:expected.locants,numberingScope:"parent",result:expected.text,
          nameFragments:[],componentBindings:[nameComponentBinding(expected)],dependsOn:["component."+parent],verification:"verified",
          explanation:{en:`The multiplier ${expected.text}- counts ${count} distinct ${rootText} branches. Each branch has its own C–N bond to the suffix-bearing amine nitrogen, so the repeated N locants refer to separate attachments at that nitrogen rather than numbered parent carbons.`,
            es:`El multiplicador ${expected.text}- cuenta ${count} ramas distintas de ${rootText}. Cada rama tiene su propio enlace C–N con el nitrógeno de la función amina; los localizadores N repetidos señalan uniones distintas a ese nitrógeno, no carbonos numerados del padre.`}};
        decisions.push(decision);(target.decisionIds??=[]).push(id);
        target.advancedExplanation=[target.advancedExplanation,decision.explanation[language]].filter(Boolean).join(" ");
        continue;
      }
    }
    const halo=graph&&sharedHalogenCount(graph,expected.atomIds,expected.bondIds,count);
    if(!halo)continue;
    const step=steps.find(s=>s.componentIds.includes(expected.id.replace(/\.multiplier$/, "")) && s.title!==numberingTitle);
    if(!step?.explanation.trim()) continue;
    const id="component-multiplier."+parent;
    const elementsText=halo.element==="F"?{en:"fluorine",es:"flúor"}:halo.element==="Cl"?{en:"chlorine",es:"cloro"}
      :halo.element==="Br"?{en:"bromine",es:"bromo"}:{en:"iodine",es:"yodo"};
    const internal=expected.numberingScope!=="parent";
    const scopeLabel=inventory.components.find(c=>c.id===expected.numberingScope)?.text??expected.numberingScope;
    const decision:PedagogicalDecision={id,kind:"functional-multiplicity",family:"verified-shared-center-halogen-multiplier",
      rule:profile==="blue-book-2013"?"P-14.2.1":"multiplier-counts-distinct-halogen-atoms-on-one-carbon",evidenceSource:"exact multiplier interval, distinct mapped halogen atoms and their shared carbon bonds",
      atomIds:[...expected.atomIds,halo.center],bondIds:expected.bondIds,locants:expected.locants,numberingScope:expected.numberingScope,
      result:expected.text,nameFragments:[],componentBindings:[nameComponentBinding(expected)],dependsOn:["component."+parent],verification:"verified",
      explanation:{en:`The prefix ${expected.text}- corresponds to ${count} distinct ${elementsText.en} atoms, each bonded to the same carbon. ${internal?`This count belongs inside the ${scopeLabel} group; it does not mean ${count} separate groups on the parent.`:`The multiplier counts these separate halogen attachments.`}`,
        es:`El prefijo ${expected.text}- corresponde a ${count} átomos distintos de ${elementsText.es}, cada uno enlazado al mismo carbono. ${internal?`Este recuento pertenece al interior del grupo ${scopeLabel}; no significa que haya ${count} grupos separados en el padre.`:`El multiplicador cuenta estas uniones halogenadas distintas.`}`}};
    decisions.push(decision);
    (step.decisionIds??=[]).push(id);
    appendMultiplicityRationale(step,decision.explanation[language],language,profile);
  }
  const step = steps.find(s=>s.title === numberingTitle);
  if (step?.target && step.explanation.trim()) {
    const id = "component.parent-numbering";
    const entries = inventory.components.filter(c=>c.aspect==="locants" && c.numberingScope==="parent");
    decisions.push({id,kind:"conventional-numbering",family:"mapped-components",rule:"presented-parent-locant-map",
      evidenceSource:"reconciled parent map and visible numbering step",atomIds:[...step.target.atomIds],
      bondIds:step.target.bondIds.map(([a,b])=>[a,b]),
      locants:step.target.locants.map(([,n])=>n),numberingScope:"parent",result:"parent locants",
      explanation:{en:language==="en"?step.explanation:"",es:language==="es"?step.explanation:""},
      nameFragments:[],componentBindings:entries.map(nameComponentBinding),dependsOn:[],verification:"verified"});
    (step.decisionIds ??= []).push(id);
  }
  return decisions;
}
