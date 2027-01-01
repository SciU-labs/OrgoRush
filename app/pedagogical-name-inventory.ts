import { verifiedScopedAlkanylLocant, verifiedSubstitutedAlkanylLocant, isSubstitutedAlkanylName } from "./named-alkanyl-evidence.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import { chemicalGraphFingerprint, reconcileSystematicName, type NameComponent, type ValidatedNameDerivation } from "./validated-name-derivation.ts";
import { parsePurineSyntax } from "./purine-derivation.ts";
import { analyzeStereochemicalEquivalence } from "./structural-derivation.ts";

export type ExpectedNameComponent = {
  id: string;
  role: string;
  aspect: "identity" | "locants" | "multiplicity" | "stem" | "scope" | "assembly";
  text: string;
  start: number;
  end: number;
  numberingScope: string;
  locants: (number | string)[];
  dependsOn: string[];
  atomIds: number[];
  bondIds: [number, number][];
  evidence: "available" | "insufficient";
};
export type PedagogicalNameInventory = {
  name: string;
  sourceName: string;
  components: ExpectedNameComponent[];
  syntax: {start: number; end: number; text: string}[];
  limitations: string[];
  parentForm?: {en: string; es: string; mode: "suffix-elision" | "unsaturated-stem"};
};
export type NameComponentBinding = Pick<ExpectedNameComponent, "id" | "start" | "end" | "numberingScope" | "aspect">;

export type RepeatedAlkylBranchEvidence = {
  source: NameComponent;
  count: number;
  prefix: string;
  alkyl: string;
  scope: string;
  branches: {atomIds:number[]; anchorAtomId:number; attachmentBond:[number,number]}[];
  atomIds: number[];
  bondIds: [number,number][];
  locants: number[];
  locantAtomIds: number[];
  locantBondIds: [number,number][];
  locantComponent?: NameComponent;
};

export function nameComponentBinding(component: ExpectedNameComponent): NameComponentBinding {
  const {id, start, end, numberingScope, aspect} = component;
  return {id, start, end, numberingScope, aspect};
}

/** Prove a written di/tri/tetra-alkyl prefix from separate, equivalent
 * carbon branches and their actual attachment bonds. This is intentionally
 * limited to acyclic alkyl branches; unsupported graphs fail closed. */
export function repeatedAlkylBranchEvidence(source: NameComponent, derivation: ValidatedNameDerivation,
  graph: GeneratedMolecule): RepeatedAlkylBranchEvidence | null {
  const match=/^(?:(\d+(?:,\d+)*-)?)((?:di|tri|tetra))(methyl|ethyl|propyl|butyl|pentyl|hexyl|metil|etil|propil|butil|pentil|hexil)$/.exec(source.text);
  if(source.role!=="prefix"||!source.parentId||!match)return null;
  const count=({di:2,tri:3,tetra:4} as Record<string,number>)[match[2]!];
  const parent=derivation.components.find(component=>component.id===source.parentId);
  if(!count||!parent||!source.atomIds.length)return null;
  const atomSet=new Set(source.atomIds),parentSet=new Set(parent.atomIds);
  if(new Set(source.atomIds).size!==source.atomIds.length)return null;
  const graphEdges=graph.bonds.filter(([a,b])=>atomSet.has(a)||atomSet.has(b));
  const declared=new Set(source.bondIds.map(([a,b])=>edgeKey(a,b)));
  if(graphEdges.some(([a,b])=>!declared.has(edgeKey(a,b)))||source.bondIds.some(([a,b])=>
    !graph.bonds.some(([x,y])=>edgeKey(a,b)===edgeKey(x,y))))return null;
  const unseen=new Set(source.atomIds),groups:number[][]=[];
  while(unseen.size){
    const seed=unseen.values().next().value as number;unseen.delete(seed);const group=[seed],queue=[seed];
    while(queue.length){const current=queue.pop()!;for(const [a,b] of graph.bonds){
      const next=a===current?b:b===current?a:undefined;
      if(next!==undefined&&atomSet.has(next)&&unseen.has(next)){unseen.delete(next);group.push(next);queue.push(next);}
    }}groups.push(group);
  }
  if(groups.length!==count)return null;
  const branches:{atomIds:number[];anchorAtomId:number;attachmentBond:[number,number]}[]=[];
  const signatures:string[]=[];
  for(const group of groups){
    const members=new Set(group),edges=graph.bonds.filter(([a,b])=>members.has(a)&&members.has(b));
    if(group.some(id=>graph.atoms.find(atom=>atom.id===id)?.element!=="C")||edges.length!==group.length-1)return null;
    const boundary=graphEdges.filter(([a,b])=>members.has(a)!==members.has(b));
    if(boundary.length!==1)return null;
    const [a,b]=boundary[0]!,root=members.has(a)?a:b,anchor=members.has(a)?b:a;
    if(!parentSet.has(anchor)||!declared.has(edgeKey(a,b)))return null;
    const visit=(id:number,previous:number|undefined):string=>{
      const children=graph.bonds.filter(([x,y])=>(x===id&&y!==previous&&members.has(y))||(y===id&&x!==previous&&members.has(x)))
        .map(([x,y,order=1])=>{const child=x===id?y:x;return `${order}:${visit(child,id)}`;}).sort();
      return `C(${children.join(",")})`;
    };
    branches.push({atomIds:group,anchorAtomId:anchor,attachmentBond:[a,b]});signatures.push(visit(root,undefined));
  }
  if(new Set(signatures).size!==1)return null;
  const atomIds=[...new Set(branches.flatMap(branch=>branch.atomIds))];
  const bondIds=source.bondIds.map(([a,b]):[number,number]=>[a,b]);
  const locantText=match[1]?.slice(0,-1),writtenLocants=locantText?locantText.split(",").map(Number):[];
  const ringCandidates=(graph.rings??[]).filter(ring=>ring.atomIds.length===6&&ring.atomIds.every(id=>parentSet.has(id))
    &&ring.atomIds.every(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C"));
  let locants:number[]=[],locantAtomIds:number[]=[],locantBondIds:[number,number][]=[],locantComponent:NameComponent|undefined;
  const rootAnchorIds=new Set(derivation.components.filter(component=>component.id==="parent"||component.role==="suffix")
    .flatMap(component=>component.atomIds));
  for(const ring of ringCandidates){
    const ringSet=new Set(ring.atomIds),ringEdges=graph.bonds.filter(([a,b])=>ringSet.has(a)&&ringSet.has(b));
    if(ringEdges.length!==6||ring.atomIds.some(id=>ringEdges.filter(([a,b])=>a===id||b===id).length!==2))continue;
    const external=graph.bonds.filter(([a,b])=>ringSet.has(a)!==ringSet.has(b)
      &&rootAnchorIds.has(ringSet.has(a)?b:a));
    if(external.length!==1)continue;
    const root=ringSet.has(external[0]![0])?external[0]![0]:external[0]![1];
    const anchors=branches.map(branch=>branch.anchorAtomId);
    if(anchors.some(id=>!ringSet.has(id)))continue;
    const neighbours=ringEdges.filter(([a,b])=>a===root||b===root).map(([a,b])=>a===root?b:a);
    const routes:number[][]=[];
    for(const first of neighbours){
      const route=[root,first];let previous=root,current=first;
      while(route.length<6){const next=ringEdges.flatMap(([a,b])=>a===current?[b]:b===current?[a]:[]).find(id=>id!==previous);
        if(next===undefined||next===root)break;route.push(next);previous=current;current=next;}
      if(route.length===6&&ringEdges.some(([a,b])=>edgeKey(a,b)===edgeKey(route[5]!,root)))routes.push(route);
    }
    const tokenComponent=derivation.components.find(candidate=>candidate.parentId===parent.id&&candidate.role==="prefix"
      &&candidate!==source&&/^\d+(?:,\d+)*$/.test(candidate.text)
      &&sameIds(candidate.atomIds,anchors));
    const candidateLocants=writtenLocants.length?writtenLocants:tokenComponent?.text.split(",").map(Number)??[];
    if(candidateLocants.length!==count||new Set(candidateLocants).size!==count||candidateLocants.some(n=>n<2||n>6))continue;
    const validRoutes=routes.filter(route=>sameIds(route.filter((_,index)=>candidateLocants.includes(index+1)),anchors));
    if(!validRoutes.length)continue;
    const pathBonds=new Map<string,[number,number]>();
    for(const site of anchors){
      const paths=validRoutes.map(route=>route.slice(0,route.indexOf(site)+1)).filter(path=>path.length>0);
      const shortest=Math.min(...paths.map(path=>path.length));
      for(const path of paths.filter(item=>item.length===shortest))for(let i=0;i<path.length-1;i++){
        const pair:[number,number]=[path[i]!,path[i+1]!];pathBonds.set(edgeKey(...pair),pair);
      }
    }
    locants=candidateLocants;locantAtomIds=[...new Set(anchors)];locantBondIds=[...pathBonds.values()];
    locantComponent=tokenComponent;break;
  }
  if(writtenLocants.length&&!locants.length)return null;
  return {source,count,prefix:match[2]!,alkyl:match[3]!,scope:parent.id,branches,atomIds,
    bondIds,locants,locantAtomIds,locantBondIds,...(locantComponent?{locantComponent}:{})};
}

function edgeKey(a:number,b:number){return `${Math.min(a,b)}:${Math.max(a,b)}`;}
function sameIds(left:readonly number[],right:readonly number[]){return left.length===right.length
  &&new Set(left).size===left.length&&left.every(id=>right.includes(id));}

const independentProofs = new WeakMap<GeneratedMolecule,{signature:string; entries:Map<string,ValidatedNameDerivation|null>}>();
function independentlyReconcile(graph:GeneratedMolecule,name:string) {
  const signature=JSON.stringify([graph.atoms,graph.bonds,graph.rings,graph.fusedRingJunctionStereo,graph.fusedRingSystemStereo,graph.fusedPolycyclicStereo]);
  let cache=independentProofs.get(graph);
  if(!cache || cache.signature!==signature){
    cache={signature,entries:new Map()};
    independentProofs.set(graph,cache);
  }
  if(!cache.entries.has(name)){
    if(cache.entries.size>=16)cache.entries.clear();
    cache.entries.set(name,reconcileSystematicName(structuredClone(graph),name));
  }
  return cache.entries.get(name)??null;
}

/** Compare chemical claims, including their written scopes, with a complete
 * independently reconstructed assignment. Display targets and prose are not
 * chemical proof. Keep each symmetry assignment intact across all components. */
function chemicalAssignmentKey(model: Pick<ValidatedNameDerivation,"components"|"parentAtomIds">) {
  const pairs=(items:readonly (readonly [number,number|string])[] = []) =>
    items.map(([a,b])=>JSON.stringify([a,b])).sort();
  const edges=(items:readonly (readonly [number,number])[] = [])=>items.map(([a,b])=>edgeKey(a,b)).sort();
  const spans=(items:NameComponent["writtenLocants"] = [])=>items.map(w=>JSON.stringify([w.start,w.end,w.atomId,w.locant])).sort();
  return JSON.stringify([model.parentAtomIds,model.components.map(c=>[
    c.id,c.role,c.text,c.start,c.end,c.parentId??null,c.locant??null,c.numberingScope??null,
    c.attachmentScope??null,c.mappingGroup??null,c.equivalenceGroup??null,c.externalMultiplier??null,c.nLocantStarts??[],
    [...c.atomIds].sort((a,b)=>a-b),edges(c.bondIds),edges(c.attachmentBonds),pairs(c.numbering),
    pairs(c.internalNumbering),pairs(c.scopedInternalNumbering),spans(c.writtenLocants),spans(c.scopedWrittenLocants),
    (c.equivalentInternalNumberings??[]).map(p=>JSON.stringify(pairs(p))).sort(),
    (c.additionalIdentitySpans??[]).map(s=>JSON.stringify([s.start,s.end,s.text])).sort(),
  ]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))]);
}

/** Compare a complete assignment after one graph-wide permutation. A scoped
 * alkanyl path may independently choose either equivalent terminal carbon
 * only when its written locant and rooted path have been reconstructed. */
function equivalentAssignmentKey(model: Pick<ValidatedNameDerivation,"components"|"parentAtomIds">,
  graph:GeneratedMolecule,name:string) {
  return chemicalAssignmentKey({...model,components:model.components.map(component=>{
    const written=component.scopedWrittenLocants;
    return component.scopedInternalNumbering && written?.length===1
      && verifiedSubstitutedAlkanylLocant(graph,component,written[0]!,name)
      ? {...component,scopedInternalNumbering:[]} : component;
  })});
}

function permuteAssignment(model:Pick<ValidatedNameDerivation,"components"|"parentAtomIds">,map:Map<number,number>) {
  const id=(atom:number)=>map.get(atom)!;
  const edges=(bonds:[number,number][])=>bonds.map(([a,b]):[number,number]=>[id(a),id(b)]);
  const numbering=(pairs:[number,number|string][])=>pairs.map(([a,n]):[number,number|string]=>[id(a),n]);
  const locants=(items:NonNullable<NameComponent["writtenLocants"]>)=>items.map(w=>({...w,atomId:id(w.atomId)}));
  return {parentAtomIds:model.parentAtomIds.map(id),components:model.components.map(c=>({...c,
    atomIds:c.atomIds.map(id),bondIds:edges(c.bondIds),numbering:numbering(c.numbering),
    ...(c.attachmentBonds?{attachmentBonds:edges(c.attachmentBonds)}:{}),
    ...(c.internalNumbering?{internalNumbering:c.internalNumbering.map(([a,n]):[number,number]=>[id(a),n])}:{}),
    ...(c.scopedInternalNumbering?{scopedInternalNumbering:c.scopedInternalNumbering.map(([a,n]):[number,number]=>[id(a),n])}:{}),
    ...(c.equivalentInternalNumberings?{equivalentInternalNumberings:c.equivalentInternalNumberings.map(p=>p.map(([a,n]):[number,number]=>[id(a),n]))}:{}),
    ...(c.writtenLocants?{writtenLocants:locants(c.writtenLocants)}:{}),
    ...(c.scopedWrittenLocants?{scopedWrittenLocants:locants(c.scopedWrittenLocants)}:{}),
  }))};
}

function verifiedReconstructedMapping(reference:ValidatedNameDerivation,supplied:ValidatedNameDerivation,graph:GeneratedMolecule) {
  const expected=reference.evidence,claim=supplied.evidence;
  if(!expected || !claim)return !expected && !claim;
  if(JSON.stringify(expected.reconstructedGraph)!==JSON.stringify(claim.reconstructedGraph))return false;
  // An alternative mapping is allowed only when it induces an automorphism of
  // the current graph. This also permits symmetry-equivalent assignments.
  const referenceMap=new Map(expected.atomMapping),claimedMap=new Map(claim.atomMapping);
  if(referenceMap.size!==graph.atoms.length || claimedMap.size!==graph.atoms.length
    || claim.atomMapping.length!==graph.atoms.length || new Set(claimedMap.values()).size!==graph.atoms.length)return false;
  const permutation=new Map<number,number>();
  for(const [source,target] of referenceMap){const replacement=claimedMap.get(source);
    if(replacement===undefined)return false;permutation.set(target,replacement);}
  const atomKey=(a:GeneratedMolecule["atoms"][number],mapped=false)=>JSON.stringify([
    a.element,a.charge??0,a.tetrahedralParity??null,
    a.tetrahedralBondTo===undefined?null:mapped?permutation.get(a.tetrahedralBondTo):a.tetrahedralBondTo]);
  if(graph.atoms.some(a=>{const target=graph.atoms.find(b=>b.id===permutation.get(a.id));
    return !target || atomKey(a,true)!==atomKey(target);}))return false;
  const aromatic=(a:number,b:number)=>graph.rings?.some(r=>r.kind==="aromatic"&&r.atomIds.includes(a)&&r.atomIds.includes(b));
  return graph.bonds.every(([a,b,o,stereo])=>graph.bonds.some(([x,y,order,mark])=>
    (x===permutation.get(a)&&y===permutation.get(b)||y===permutation.get(a)&&x===permutation.get(b))
    && ((o??1)===(order??1) || aromatic(a,b)&&aromatic(x,y)&&[1,2].includes(o??1)&&[1,2].includes(order??1))
    && stereo===mark));
}

export function verifyChemicalNameEvidence(derivation:ValidatedNameDerivation, graph:GeneratedMolecule):string[] {
  const canonical=independentlyReconcile(graph,derivation.name);
  if(!canonical)return [derivation.chemicalGraphFingerprint
    && derivation.chemicalGraphFingerprint!==chemicalGraphFingerprint(graph)
    ? "contradictory-chemical-graph" : "independent-reconciliation-unavailable"];
  // Retained common-name presentations may carry an additional identity
  // component. Reconcile each independently established alias as a whole.
  const alternatives=Object.values(canonical.evidence?.steroidPedagogy?.commonName??{})
    .map(name=>independentlyReconcile(graph,name)).filter((item):item is ValidatedNameDerivation=>!!item);
  const candidates=[canonical,...alternatives];
  const actual=chemicalAssignmentKey(derivation);
  let independent=candidates.find(candidate=>[candidate,...candidate.symmetry?.assignments??[]]
    .some(assignment=>chemicalAssignmentKey(assignment)===actual));
  if(!independent) {
    const equivalent=equivalentAssignmentKey(derivation,graph,derivation.name);
    independent=candidates.find(candidate=>[candidate,...candidate.symmetry?.assignments??[]]
      .some(assignment=>equivalentAssignmentKey(assignment,graph,derivation.name)===equivalent));
    // A graph-wide permutation must preserve every component together.
    // Fused stereo metadata has additional locant constraints, so retain
    // exact matching until those constraints can also be transformed.
    if(!independent && !graph.fusedRingJunctionStereo && !graph.fusedRingSystemStereo && !graph.fusedPolycyclicStereo) {
      const mappings=analyzeStereochemicalEquivalence(graph,graph)?.mappings??[];
      independent=candidates.find(candidate=>[candidate,...candidate.symmetry?.assignments??[]]
        .some(assignment=>mappings.some(map=>
          equivalentAssignmentKey(permuteAssignment(assignment,map),graph,derivation.name)===equivalent)));
    }
  }
  if(!independent)return [canonical.components.some(c=>!derivation.components.some(item=>item.id===c.id))
    ?"missing-required-component-evidence":"contradictory-component-evidence"];
  if(!verifiedReconstructedMapping(independent,derivation,graph)
    || independent.evidence?.construction!==derivation.evidence?.construction
    || JSON.stringify([independent.evidence?.stereo,independent.evidence?.parentSelection,independent.evidence?.numbering,
      independent.evidence?.rules,independent.evidence?.steroidPedagogy])!==JSON.stringify([derivation.evidence?.stereo,
      derivation.evidence?.parentSelection,derivation.evidence?.numbering,derivation.evidence?.rules,derivation.evidence?.steroidPedagogy])
    || independent.principalGroup!==derivation.principalGroup || independent.parentSystem!==derivation.parentSystem
    || independent.localizedSourceName!==derivation.localizedSourceName
    || independent.stereochemicalBaseName!==derivation.stereochemicalBaseName
    || JSON.stringify(independent.stereochemicalDescriptors)!==JSON.stringify(derivation.stereochemicalDescriptors))
    return ["contradictory-derivation-identity"];
  return [];
}

/** Inventory is built from the reconciler's components, before and independently
 * of pedagogical decisions. It never translates or searches for a fragment. */
export function buildPedagogicalNameInventory(derivation: ValidatedNameDerivation, graph: GeneratedMolecule,
  name = derivation.name): PedagogicalNameInventory {
  const inventory: PedagogicalNameInventory = {name, sourceName: derivation.name, components: [], syntax: [], limitations: []};
  inventory.limitations.push(...verifyChemicalNameEvidence(derivation,graph));
  if(inventory.limitations.length)return inventory;
  const independent = independentlyReconcile(graph,name===derivation.name?name:derivation.name)!;
  if (Object.values(independent.evidence?.steroidPedagogy?.commonName ?? {}).includes(name)) {
    inventory.components.push({id:"retained-identity",role:"retained-name",aspect:"identity",text:name,start:0,end:name.length,
      numberingScope:"parent",locants:[],dependsOn:[],atomIds:graph.atoms.map(a=>a.id),
      bondIds:graph.bonds.map(([a,b])=>[a,b]),evidence:"available"});
    return inventory;
  }
  if (name !== derivation.name) {
    inventory.limitations.push("active-name-has-no-verified-component-offsets");
    return inventory;
  }
  const atoms = new Set(graph.atoms.map(a => a.id));
  const hasBond = (a: number, b: number) => graph.bonds.some(([x,y]) => a === x && b === y || a === y && b === x);
  const add = (component: ExpectedNameComponent) => {
    if (!component.text || !Number.isInteger(component.start) || !Number.isInteger(component.end)
      || component.start < 0 || component.end <= component.start || component.end > name.length
      || name.slice(component.start, component.end) !== component.text) {
      inventory.limitations.push("invalid-component-interval:" + component.id);
      return;
    }
    const validEvidence = component.atomIds.length > 0 && component.atomIds.every(id => atoms.has(id))
      && component.bondIds.every(([a,b]) => hasBond(a,b));
    inventory.components.push({...component, evidence: validEvidence ? component.evidence : "insufficient"});
  };
  const steroid = derivation.evidence?.steroidPedagogy;
  // The existing steroid reconciler supplies identity, functions and locants.
  // This bounded surface form describes its already-validated stem/ene/oxo
  // spelling. Other forms keep an explicit unsupported-inventory limitation.
  if (steroid) {
    const match = /^([a-z]+)-(\d+)-(ene|eno)-(\d+(?:,\d+)*)-(dione|diona)$/.exec(name);
    if (!match) {
      inventory.limitations.push("steroid-surface-components-unavailable");
      return inventory;
    }
    const rootEnd = match[1]!.length, alkeneStart = rootEnd + 1;
    const eneStart = alkeneStart + match[2]!.length + 1;
    const oxoStart = eneStart + match[3]!.length + 1, suffixStart = oxoStart + match[4]!.length + 1;
    const parent = derivation.components.find(c => c.id === "parent")!;
    const functions = steroid.functions.filter(f => f.kind === "ketone");
    const carbonylAtoms = functions.flatMap(f => f.atomIds), carbonylBonds = functions.flatMap(f => f.bondIds);
    const base = {numberingScope: "parent", dependsOn: [] as string[], evidence: "available" as const};
    add({...base,id:"parent",role:"parent",aspect:"identity",text:match[1]!,start:0,end:rootEnd,
      locants:[],atomIds:parent.atomIds,bondIds:parent.bondIds});
    const alkene = steroid.unsaturations.find(u => u.locant === Number(match[2]));
    add({...base,id:"steroid.ene-locants",role:"locant",aspect:"locants",text:match[2]!,start:alkeneStart,end:eneStart-1,
      locants:[Number(match[2])],atomIds:alkene?.atomIds ?? [],bondIds:alkene?.bondIds ?? []});
    add({...base,id:"steroid.ene",role:"unsaturation",aspect:"identity",text:match[3]!,start:eneStart,end:oxoStart-1,
      locants:[Number(match[2])],atomIds:alkene?.atomIds ?? [],bondIds:alkene?.bondIds ?? []});
    const written = match[4]!.split(",").map(Number);
    const verified = written.length === functions.length && written.every(n => functions.some(f => f.locant === n));
    add({...base,id:"steroid.oxo-locants",role:"locant",aspect:"locants",text:match[4]!,start:oxoStart,end:suffixStart-1,
      dependsOn:["steroid.oxo"],locants:written,atomIds:verified ? carbonylAtoms : [],bondIds:carbonylBonds});
    add({...base,id:"steroid.oxo",role:"suffix",aspect:"identity",text:match[5]!,start:suffixStart,end:name.length,
      locants:written,atomIds:verified ? carbonylAtoms : [],bondIds:carbonylBonds});
    add({...base,id:"steroid.oxo-multiplier",role:"multiplier",aspect:"multiplicity",text:"di",start:suffixStart,end:suffixStart+2,
      dependsOn:["steroid.oxo"],locants:written,atomIds:verified && functions.length === 2 ? carbonylAtoms : [],bondIds:carbonylBonds});
    inventory.parentForm = {en:steroid.family,es:{gonane:"gonano",estrane:"estrano",androstane:"androstano",pregnane:"pregnano"}[steroid.family],
      mode:"unsaturated-stem"};
  } else if (derivation.parentSystem === "purine") {
    const syntax = parsePurineSyntax(name);
    if (!syntax) {
      inventory.limitations.push("purine-surface-components-unavailable");
      return inventory;
    }
    const parent = derivation.components.find(c => c.id === "parent");
    for (const kind of ["parent", "methyl", "hydro", "indicated", "oxo"] as const) {
      const segment = syntax[kind];
      const id = kind === "parent" ? kind : "purine-" + kind;
      const mapped = derivation.components.find(c => c.id === id);
      if (!segment && !mapped) continue;
      if (!segment || !mapped || mapped.start !== segment.start || mapped.text !== segment.text
        || mapped.end !== segment.start + segment.text.length
        || mapped.numbering.length !== segment.positions.length
        || mapped.numbering.some(([atom, n], i) => n !== segment.positions[i]
          || !parent?.numbering.some(([parentAtom, p]) => atom === parentAtom && n === p))) {
        inventory.limitations.push("purine-component-mapping-mismatch:" + id);
        continue;
      }
      const base = {numberingScope:"parent", dependsOn:[] as string[], evidence:"available" as const,
        atomIds:mapped.atomIds, bondIds:mapped.bondIds, locants:segment.positions};
      const unit = (unitId: string, role: string, aspect: ExpectedNameComponent["aspect"], start: number, end: number,
        evidence: Partial<Pick<ExpectedNameComponent, "atomIds" | "bondIds" | "locants">> = {}) =>
        add({...base,...evidence,id:unitId,role,aspect,start,end,text:name.slice(start,end)});
      if (kind === "parent") {
        unit(id, mapped.role, "identity", mapped.start, mapped.end);
        if (segment.text === "purin") inventory.parentForm = {en:"purine",es:"purina",mode:"suffix-elision"};
      } else if (kind === "indicated") {
        for (const [i, [atom, position]] of mapped.numbering.entries()) {
          // In the validated spelling each indicated-H unit is a single digit followed by H.
          const start = mapped.start + i * 3;
          const site = {atomIds:[atom],bondIds:[],locants:[position]};
          unit(id + ".locant." + i, "locant", "locants", start, start + 1, site);
          unit(id + ".symbol." + i, "indicated-hydrogen", "identity", start + 1, start + 2, site);
        }
      } else {
        const locantsEnd = mapped.start + segment.text.indexOf("-");
        const term = {methyl:"methyl",hydro:"hydro",oxo:"one"}[kind];
        const termStart = mapped.end - term.length;
        unit(id + ".locants", "locant", "locants", mapped.start, locantsEnd,
          {atomIds:mapped.numbering.map(([atom]) => atom),bondIds:[]});
        if (termStart > locantsEnd + 1) unit(id + ".multiplier", "multiplier", "multiplicity", locantsEnd + 1, termStart);
        unit(id, mapped.role, "identity", termStart, mapped.end);
      }
    }
    if (derivation.components.some(c => c.role !== "parent" && !["purine-methyl", "purine-hydro", "purine-indicated", "purine-oxo"].includes(c.id)))
      inventory.limitations.push("purine-unmapped-component");
  } else {
    for (const component of derivation.components) {
      const scope = component.numberingScope ?? (component.locant === "N" && component.numbering.some(([,n])=>typeof n==="number")
        ? component.id : component.parentId && component.parentId !== "parent" ? component.parentId : "parent");
      let start = component.start, end = component.end, text = component.text;
      const written = [...component.writtenLocants ?? [], ...component.scopedWrittenLocants ?? []]
        .filter(w => w.start >= start && w.end <= end);
      // Ring/chain parent components sometimes enclose their written suffix.
      // Their own declared locant span bounds the stem without a name search.
      if (component.role === "parent" && written.length) {
        const first = Math.min(...written.map(w => w.start));
        if (first > start && name[first-1] === "-" && /^[a-záéíóúñ]+$/i.test(name.slice(start,first-1))) {
          end = first-1;
          text = name.slice(start,end);
        }
      }
      // A named substituent's verification region includes every internal
      // graph edge and each edge to its containing component. The display
      // target may be smaller, but cannot replace this evidence.
      const ownerForEvidence=derivation.components.find(item=>item.id===component.parentId);
      const atomsForEvidence=new Set(component.atomIds);
      const ownerAtomsForEvidence=new Set(ownerForEvidence?.atomIds ?? []);
      const declaredEdges=new Set(component.bondIds.map(([a,b])=>edgeKey(a,b)));
      const disjointOwner=ownerForEvidence && !component.atomIds.some(id=>ownerAtomsForEvidence.has(id));
      const namedContainer=derivation.components.some(item=>item.parentId===component.id);
      const requiredEdges=graph.bonds.filter(([a,b])=>
        atomsForEvidence.has(a)&&atomsForEvidence.has(b)
        || (disjointOwner || namedContainer) && (atomsForEvidence.has(a)&&!atomsForEvidence.has(b)&&ownerAtomsForEvidence.has(b)
          || atomsForEvidence.has(b)&&!atomsForEvidence.has(a)&&ownerAtomsForEvidence.has(a)));
      const validRegion=component.atomIds.length>0 && atomsForEvidence.size===component.atomIds.length
        && component.atomIds.every(id=>graph.atoms.some(atom=>atom.id===id))
        && declaredEdges.size===component.bondIds.length
        && component.bondIds.every(([a,b])=>(atomsForEvidence.has(a)||atomsForEvidence.has(b))
          && graph.bonds.some(([x,y])=>edgeKey(a,b)===edgeKey(x,y)))
        && requiredEdges.every(([a,b])=>declaredEdges.has(edgeKey(a,b)));
      const identityEvidence=(component.role==="prefix"||component.role==="substituent") && ownerForEvidence && !validRegion
        ? "insufficient" as const : "available" as const;
      add({id:component.id,role:component.role,aspect:"identity",text,start,end,numberingScope:scope,
        locants:component.numbering.map(([,n]) => n),dependsOn:component.parentId ? [component.parentId] : [],
        atomIds:component.atomIds,bondIds:component.bondIds,evidence:identityEvidence});
      for(const [index,span] of (component.additionalIdentitySpans??[]).entries())
        add({id:component.id+".identity."+index,role:component.role,aspect:"identity",...span,
          numberingScope:scope,locants:[],dependsOn:[component.id],atomIds:component.atomIds,
          bondIds:component.bondIds,evidence:"available"});
      if (component.locant === "N" && name.slice(component.start-3,component.start) === "N-(") {
        const nitrogen = graph.atoms.find(a=>a.element === "N" && component.bondIds.some(([aId,bId])=>
          a.id === aId && component.atomIds.includes(bId) || a.id === bId && component.atomIds.includes(aId)));
        add({id:component.id+".attachment-locant",role:"locant",aspect:"locants",text:"N",
          start:component.start-3,end:component.start-2,numberingScope:"parent",locants:["N"],dependsOn:[component.id],
          atomIds:nitrogen ? [nitrogen.id] : [],bondIds:[],evidence:"available"});
      }
      for (const [index, locant] of written.entries()) {
        const numbering=[...component.numbering,...component.internalNumbering??[],...component.scopedInternalNumbering??[]];
        const requiresAlkanylProof=/^[a-z]+an-\d+-(?:yl|il)$/.test(component.text);
        const requiresSubstitutedProof=isSubstitutedAlkanylName(component.text) && locant.start===component.start;
        const mapped=requiresAlkanylProof ? verifiedScopedAlkanylLocant(graph,component,locant,name) : requiresSubstitutedProof ? verifiedSubstitutedAlkanylLocant(graph,component,locant,name) : numbering.some(([id,n])=>id===locant.atomId&&n===locant.locant)
          ||derivation.components.some(sibling=>(sibling.parentId===component.parentId||sibling.parentId===component.id)
            &&sibling.numbering.some(([id,n])=>id===locant.atomId&&n===locant.locant))
          ||component.role==="parent"&&component.writtenLocants?.some(w=>w===locant)
            &&component.atomIds.includes(locant.atomId)
          ||component.scopedWrittenLocants?.some(w=>w===locant)&&component.scopedInternalNumbering?.some(([id,n])=>id===locant.atomId&&n===locant.locant);
        add({id:component.id+".written."+index,role:"locant",aspect:"locants",text:name.slice(locant.start,locant.end),
          start:locant.start,end:locant.end,numberingScope:component.role === "parent" ? scope : component.id,locants:[locant.locant],dependsOn:[component.id],
          atomIds:[locant.atomId],bondIds:[],evidence:mapped?"available":"insufficient"});
      }
      // A grouped prefix can start with a locant in its own scope while
      // its attachment locant is written outside the group's interval.
      const owner=derivation.components.find(item=>item.id===component.parentId);
      if(owner && component.locant!==undefined && written.some(item=>item.start===component.start)) {
        const token=String(component.locant);
        const before=name.slice(0,component.start);
        const match=/(?:^|[^\d])(\d+|N)-[\[(]$/.exec(before);
        const site=owner.numbering.find(([,n])=>String(n)===token)?.[0];
        if(match?.[1]===token && site!==undefined && component.bondIds.some(([a,b])=>
          a===site&&component.atomIds.includes(b)||b===site&&component.atomIds.includes(a))) {
          const offset=component.start-2-token.length;
          add({id:component.id+".attachment-locant",role:"locant",aspect:"locants",text:token,
            start:offset,end:offset+token.length,numberingScope:owner.id,locants:[component.locant],
            dependsOn:[component.id],atomIds:[site],bondIds:[],evidence:"available"});
        }
      }
      if(!written.some(item=>item.start===component.start)) addComponentModifiers(component, scope, add);
      const repeated=repeatedAlkylBranchEvidence(component,derivation,graph);
      if(repeated){
        const multiplierId=component.id+".multiplier",existing=inventory.components.find(item=>item.id===multiplierId);
        const start=component.start+component.text.indexOf(repeated.prefix);
        const multiplier:ExpectedNameComponent={id:multiplierId,role:"multiplier",aspect:"multiplicity",text:repeated.prefix,
          start,end:start+repeated.prefix.length,numberingScope:repeated.scope,locants:repeated.locants,
          dependsOn:[component.id],atomIds:[...new Set([...repeated.atomIds,...repeated.branches.map(branch=>branch.anchorAtomId)])],
          bondIds:repeated.bondIds,evidence:"available"};
        if(existing)Object.assign(existing,multiplier);else add(multiplier);
        const locantId=repeated.locantComponent?repeated.locantComponent.id+".rooted-locants":component.id+".locants";
        const locantComponent=inventory.components.find(item=>item.id===locantId);
        if(locantComponent&&repeated.locants.length){
          locantComponent.numberingScope=repeated.scope;locantComponent.locants=repeated.locants;
          locantComponent.atomIds=repeated.locantAtomIds;locantComponent.bondIds=repeated.locantBondIds;
        }else if(repeated.locantComponent&&repeated.locants.length){
          add({id:locantId,role:"locant",aspect:"locants",text:repeated.locantComponent.text,
            start:repeated.locantComponent.start,end:repeated.locantComponent.end,numberingScope:repeated.scope,
            locants:repeated.locants,dependsOn:[component.id,repeated.locantComponent.id],
            atomIds:repeated.locantAtomIds,bondIds:repeated.locantBondIds,evidence:"available"});
        }
      }
      const multiplier = [undefined,undefined,"di","tri","tetra"][component.atomIds.length];
      if (multiplier && component.role === "prefix" && component.atomIds.every(id=>
        ["F","Cl","Br","I"].includes(graph.atoms.find(a=>a.id===id)?.element ?? ""))
        && component.text.startsWith(multiplier)) {
        add({id:component.id+".multiplier",role:"multiplier",aspect:"multiplicity",text:multiplier,
          start:component.start,end:component.start+multiplier.length,numberingScope:scope,locants:[],dependsOn:[component.id],
          atomIds:component.atomIds,bondIds:component.bondIds,evidence:"available"});
      }
    }
    if (derivation.evidence?.construction === "fused-naphthalene"
      && inventory.components.some(c=>c.id==="parent" && /^(naphthalen|naftalen)$/.test(c.text)))
      inventory.parentForm = {en:"naphthalene",es:"naftaleno",mode:"suffix-elision"};
  }
  const parent = inventory.components.find(c=>c.id==="parent");
  if (parent && inventory.parentForm) add({...parent,id:"parent.stem",role:"parent-stem",aspect:"stem",dependsOn:["parent"]});
  if (inventory.components.some(c=>c.aspect==="locants" && c.numberingScope!=="parent")) {
    add({id:"name.scopes",role:"scope-composition",aspect:"scope",text:name,start:0,end:name.length,
      numberingScope:"parent",locants:[],dependsOn:[],atomIds:graph.atoms.map(a=>a.id),
      bondIds:graph.bonds.map(([a,b])=>[a,b]),evidence:"available"});
  }
  if (inventory.components.length > 1) add({id:"name.assembly",role:"assembly",aspect:"assembly",text:name,start:0,end:name.length,
    numberingScope:"parent",locants:[],dependsOn:inventory.components.map(c=>c.id),atomIds:graph.atoms.map(a=>a.id),
    bondIds:graph.bonds.map(([a,b])=>[a,b]),evidence:"available"});
  const covered = new Set(inventory.components.filter(c=>c.aspect!=="assembly" && c.aspect!=="scope").flatMap(c => Array.from({length:c.end-c.start},(_,i)=>c.start+i)));
  for (const match of name.matchAll(/[\s,\-()[\]{}]+|[^\s,\-()[\]{}]+/g)) {
    const start = match.index!;
    if (/^[\s,\-()[\]{}]+$/.test(match[0])) inventory.syntax.push({start,end:start+match[0].length,text:match[0]});
    else if ([...match[0]].some((_,i) => !covered.has(start+i))) inventory.limitations.push("unmapped-name-range:"+start+":"+(start+match[0].length));
  }
  if (!inventory.components.length) inventory.limitations.push("no-trustworthy-name-components");
  return inventory;
}

function addComponentModifiers(component: NameComponent, scope: string, add: (component: ExpectedNameComponent) => void) {
  const prefix = /^(N(?:,N)*|\d+(?:,\d+)*)-/.exec(component.text);
  if (!prefix) return;
  const positions = prefix[1]!.startsWith("N") ? [...prefix[1]!.matchAll(/N/g)].map(()=>"N")
    : prefix[1]!.split(",").map(Number);
  const base = {numberingScope:scope,dependsOn:[component.id],atomIds:component.numbering.filter(([,n])=>positions.some(p=>String(p)===String(n))).map(([id])=>id),
    bondIds:[] as [number,number][],evidence:"available" as const};
  add({...base,id:component.id+".locants",role:"locant",aspect:"locants",text:prefix[1]!,
    start:component.start,end:component.start+prefix[1]!.length,locants:positions});
  const multiplier = [undefined,undefined,"di","tri","tetra"][positions.length];
  const offset = component.start+prefix[0].length;
  if (multiplier && component.text.slice(prefix[0].length,prefix[0].length+multiplier.length) === multiplier)
    add({...base,id:component.id+".multiplier",role:"multiplier",aspect:"multiplicity",text:multiplier,
      start:offset,end:offset+multiplier.length,locants:positions,atomIds:component.atomIds,bondIds:component.bondIds});
}
