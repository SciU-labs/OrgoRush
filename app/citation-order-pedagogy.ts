import type { AppLanguage } from "./i18n.ts";
import { sharedHalogenCount } from "./component-pedagogy-evidence.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";
import { firstAlphabeticalDifference, type AlphabeticalReasoningGroup } from "./reasoning-alphabetical-order.ts";
import type { PriorityReasoningStep } from "./reasoning-derivation-adapter.ts";
import { classifyRegion, retainedSimpleAlkoxy } from "./substituent-composition-pedagogy.ts";

type Edge = [number, number];
type Region = {atomIds: readonly number[]; bondIds: readonly Edge[]};
export type CitationPeer = {
  group: AlphabeticalReasoningGroup;
  scope: string;
  start: number;
  token: string;
  parentLocants?: readonly (string|number)[];
  occurrences: Region[];
};
type CitationCount = Pick<PedagogicalDecision,"kind"|"verification"|"id"|"result"|"rule"|"bondIds"> & {term?:string};
type Context = {
  graph: GeneratedMolecule;
  name: string;
  scope: string;
  anchors: readonly number[];
  profile?: string;
  multiplicity: readonly CitationCount[];
};
const key = (name:string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z]/gi,"").toLowerCase();
const edgeKey = ([a,b]:readonly [number,number,...unknown[]]) => `${Math.min(a,b)}:${Math.max(a,b)}`;
const counts:Record<string,number> = {di:2,tri:3,tetra:4,bis:2,tris:3,tetrakis:4};
const numericTerms = /(?:^|[^a-z])(tetrakis|tetra|tris|tri|bis|di)(?=[a-z(])/gi;

function verifyPeer(peer:CitationPeer, ctx:Context) {
  const {group,occurrences,token,start}=peer, {graph}=ctx;
  // The structural route can supply a prefix without its external locant.
  // Compare the literal internal spelling before extracting alphabetical letters.
  const unwrapped=(s:string)=>s.replace(/^\((.*)\)$|^\[(.*)\]$/,(_,round,square)=>round??square);
  const withoutLocant=token.replace(/^(?:N(?:,N)*|\d+(?:,\d+)*)-/,"");
  if(peer.scope!==ctx.scope || !occurrences.length || start<0 || ctx.name.slice(start,start+token.length)!==token
    || (token!==group.citedPrefix&&withoutLocant!==group.citedPrefix)
    || !group.citedPrefix.startsWith(group.multiplier)
    || unwrapped(group.citedPrefix.slice(group.multiplier.length))!==unwrapped(group.name)
    || !group.comparisonName || key(group.name)!==group.comparisonName)return;
  const atomIds:number[]=[], bonds=new Map<string,Edge>(), signatures:string[]=[];
  const rules=new Set<string>(), internal:{prefix:string;term:string}[]=[];
  let simple:boolean|undefined;
  const retained=occurrences.every(o=>retainedSimpleAlkoxy(graph,o.atomIds,o.bondIds,group.name));
  for(const region of occurrences){
    const ids=new Set(region.atomIds);
    if(!ids.size||ids.size!==region.atomIds.length||region.atomIds.some(id=>atomIds.includes(id)||ctx.anchors.includes(id)
      ||!graph.atoms.some(a=>a.id===id)))return;
    const incident=graph.bonds.filter(([a,b])=>ids.has(a)||ids.has(b));
    const supplied=new Set(region.bondIds.map(edgeKey));
    if(incident.length!==supplied.size||incident.some(edge=>!supplied.has(edgeKey(edge))))return;
    const boundary=incident.filter(([a,b])=>ids.has(a)!==ids.has(b));
    if(boundary.length!==1)return;
    const [a,b]=boundary[0]!, anchor=ids.has(a)?b:a,root=ids.has(a)?a:b;
    if(!ctx.anchors.includes(anchor))return;
    const classification=classifyRegion(graph,region.atomIds,[[a,b]]);
    if(!classification)return;
    const elements=region.atomIds.map(id=>graph.atoms.find(atom=>atom.id===id)!.element??"C");
    // Nitro is one characteristic prefix, including both oxygen atoms.
    const nitro=group.comparisonName==="nitro"&&graph.atoms.find(atom=>atom.id===root)?.element==="N"
      &&elements.slice().sort().join(",")==="N,O,O"&&incident.filter(([x,y])=>x===root||y===root).length===3
      &&incident.filter(([x,y])=>ids.has(x)&&ids.has(y)).map(e=>e[2]??1).sort().join(",")==="1,2";
    const isSimple=retained||nitro||classification==="simple";
    if(simple!==undefined&&simple!==isSimple)return;
    simple=isSimple;
    // Unsubstituted saturated carbon paths and single atoms have a unique
    // rooted signature in the simple cases not covered by a count decision.
    if(ids.size===1||classification==="simple"&&elements.every(e=>e==="C")&&incident.length===ids.size
      &&incident.every(e=>(e[2]??1)===1)&&incident.filter(([x,y])=>x===root||y===root).length<=2)
      signatures.push(elements.join(","));
    atomIds.push(...region.atomIds);
    for(const edge of region.bondIds)bonds.set(edgeKey(edge),edge);
  }
  const supported=ctx.multiplicity.filter(d=>d.kind==="functional-multiplicity"&&d.verification==="verified"
    &&d.bondIds.length&&d.bondIds.every(e=>bonds.has(edgeKey(e))));
  if(group.multiplier){
    if(counts[group.multiplier]!==occurrences.length)return;
    const derived=["bis","tris","tetrakis"].includes(group.multiplier);
    if(derived===simple)return;
    const rule=derived?"P-14.2.2":"P-14.2.1";
    const proof=supported.some(d=>d.rule===rule&&d.result===group.multiplier
      &&occurrences.every(o=>o.bondIds.some(e=>d.bondIds.some(b=>edgeKey(e)===edgeKey(b))
        &&e.some(id=>ctx.anchors.includes(id)))));
    if(!proof&&(derived||signatures.length!==occurrences.length||new Set(signatures).size!==1))return;
    rules.add(rule);
  }else if(occurrences.length!==1)return;
  // Spelling signals a term to verify. Only an independently counted set of
  // bonds inside this complete substituent licenses retaining the multiplier.
  const used=new Set<string>();
  for(const match of group.name.matchAll(numericTerms)){
    const term=match[1]!.toLowerCase();
    const spelling=group.name.slice(match.index+match[0].length-term.length).toLowerCase();
    const proof=supported.find(d=>!used.has(d.id)&&d.result===term&&d.rule==="P-14.2.1"&&d.term
      &&spelling.startsWith(d.term.toLowerCase())&&d.bondIds.every(e=>e.every(id=>atomIds.includes(id))));
    if(!proof?.term)return;
    used.add(proof.id);internal.push({prefix:term,term:proof.term});rules.add(proof.rule);
  }
  if(retained)rules.add("P-63.2.2.2");
  rules.add(simple?"P-14.5.1":"P-14.5.2");
  return {peer,simple,retained,internal,atomIds,bondIds:[...bonds.values()],rules};
}

export function citationOrderDecision(peers:readonly CitationPeer[],ctx:Context):PedagogicalDecision|undefined {
  if(ctx.profile!=="blue-book-2013"||peers.length<2)return;
  const verified=peers.map(p=>verifyPeer(p,ctx));
  const details:{en:string;es:string}[]=[],used=new Set<NonNullable<typeof verified[number]>>();
  const sequences:string[][]=[];
  let lastVerified=-1;
  for(let i=1;i<verified.length;i++){
    const left=verified[i-1],right=verified[i];
    if(!left||!right||left.peer.start+left.peer.token.length>right.peer.start
      ||left.atomIds.some(id=>right.atomIds.includes(id)))continue;
    const a=left.peer.group.comparisonName,b=right.peer.group.comparisonName;
    const index=firstAlphabeticalDifference(a,b);
    if(!a[index]||!b[index]||a[index]!>=b[index]!)continue;
    used.add(left);used.add(right);
    if(lastVerified!==i-1)sequences.push([a]);
    sequences.at(-1)!.push(b);
    lastVerified=i;
    details.push({en:`In “${a}” and “${b}”, ${a[index]} precedes ${b[index]} at the first difference.`,
      es:`En «${a}» y «${b}», la primera diferencia es ${a[index]} antes que ${b[index]}.`});
  }
  if(!details.length)return;
  const rules=new Set<string>();
  const groups=[...used];
  const explain=(lang:"en"|"es")=>groups.map(({peer:{group},internal,simple,retained})=>{
    const en=lang==="en",name=group.name.replace(/^[(\[]|[)\]]$/g,"");
    let text=en?`“${name}” uses ${retained?"the retained simple prefix":simple?"the simple prefix":"the complete substituent name"}`
      :`«${name}» se compara por ${retained?"el prefijo simple retenido":simple?"el prefijo simple":"el nombre completo del sustituyente"}`;
    if(group.multiplier)text+=en?`. External ${group.multiplier}- counts ${counts[group.multiplier]} complete groups and is excluded`
      :`. El multiplicador externo ${group.multiplier}- cuenta ${counts[group.multiplier]} grupos completos y se excluye`;
    for(const {prefix,term} of internal)text+=en
      ?`, retaining internal ${prefix}- because “${term}” counts ${counts[prefix]} units within that substituent`
      :`, conservando ${prefix}- porque «${term}» cuenta ${counts[prefix]} unidades dentro de ese sustituyente`;
    return text+".";
  }).concat(details.map(d=>d[lang])).join(" ");
  for(const g of groups)for(const rule of g.rules)rules.add(rule);
  const bondIds=[...new Map(groups.flatMap(g=>g.bondIds.map(e=>[edgeKey(e),e] as const))).values()];
  return {id:`citation-order.${ctx.scope}`,kind:"name-assembly",family:"citation-order",rule:[...rules].join("; "),
    evidenceSource:"ordered name spans, complete substituent regions and bonds to their common parent",
    numberingScope:ctx.scope,result:sequences.map(sequence=>sequence.join(" → ")).join(" / "),
    atomIds:[...new Set(bondIds.flat())],bondIds,locants:groups.flatMap(g=>[...g.peer.parentLocants??g.peer.group.locants]),
    nameFragments:groups.map(g=>g.peer.token),dependsOn:[],verification:"verified",explanation:{en:explain("en"),es:explain("es")}};
}

/** Independently named structural fragments can also supply a count without
 * a reconciled whole name. Require the complete carbon–halogen region. */
export function structuralHalogenCounts(graph:GeneratedMolecule, groups:readonly (Region & {name:string})[]):CitationCount[] {
  return groups.flatMap(group=>{
    const atoms=group.atomIds.map(id=>graph.atoms.find(a=>a.id===id));
    const centers=atoms.filter(a=>a?.element==="C");
    if(centers.length!==1)return [];
    const center=centers[0]!.id,others=atoms.filter(a=>a?.id!==center);
    const element=others[0]?.element;
    const stem=({F:"fluoro",Cl:"chloro",Br:"bromo",I:"iodo"} as Record<string,string>)[element??""];
    const prefix=(["","","di","tri","tetra"])[others.length];
    if(!stem||!prefix||group.name!==prefix+stem+"methyl"||others.some(a=>a?.element!==element))return [];
    const edges=group.bondIds.filter(([a,b])=>a===center&&others.some(x=>x?.id===b)||b===center&&others.some(x=>x?.id===a));
    const halo=sharedHalogenCount(graph,others.map(a=>a!.id),edges,counts[prefix]!);
    if(halo?.center!==center)return [];
    return [{id:`count.halogen.${center}`,kind:"functional-multiplicity",verification:"verified",term:prefix+stem,
      result:prefix,rule:"P-14.2.1",bondIds:edges}];
  });
}

/** The local analyzer may identify an ether linkage by C–O–C. Recover its
 * complete branch by walking outward without crossing the numbered parent. */
export function localCitationPeers(groups:readonly AlphabeticalReasoningGroup[],graph:GeneratedMolecule,
  numbered:ReadonlyMap<number,number>,substituents:readonly {name:string;locant:number;atomIds:readonly number[]}[]) {
  let start=0;
  return groups.map(group=>{
    const token=group.locants.join(",")+"-"+group.citedPrefix;
    const members=substituents.filter(s=>s.name===group.sourceName);
    const locantKey=(values:readonly number[])=>[...values].sort((a,b)=>a-b).join(",");
    const sameLocants=locantKey(members.map(s=>s.locant))===locantKey(group.locants);
    const occurrences=(sameLocants?members:[]).flatMap(s=>{
      const anchor=[...numbered].find(([,n])=>n===s.locant)?.[0];
      if(anchor===undefined||!group.locants.includes(s.locant))return [];
      const seeds=s.atomIds.filter(id=>!numbered.has(id)),seed=seeds[0];
      if(seed===undefined)return [];
      const queue=[seed],atoms=new Set(queue);
      while(queue.length){
        const id=queue.pop()!;
        for(const [a,b] of graph.bonds){
          const next=a===id?b:b===id?a:undefined;
          if(next!==undefined&&!atoms.has(next)&&!numbered.has(next)){atoms.add(next);queue.push(next);}
        }
      }
      const bonds=graph.bonds.filter(([a,b])=>atoms.has(a)||atoms.has(b)).map(([a,b]):Edge=>[a,b]);
      if(seeds.some(id=>!atoms.has(id))||!bonds.some(e=>e.includes(anchor)))return [];
      if(seeds.length!==atoms.size&&!retainedSimpleAlkoxy(graph,[...atoms],bonds,group.name))return [];
      return [{atomIds:[...atoms],bondIds:bonds}];
    });
    const peer={group,start,token,scope:"parent",occurrences};start+=token.length+1;
    return peer;
  });
}

export function applyCitationOrder(step:PriorityReasoningStep,peers:readonly CitationPeer[],ctx:Context,
  language:AppLanguage,existingSteps:readonly PriorityReasoningStep[]=[]){
  const decision=citationOrderDecision(peers,ctx);
  if(decision && !step.decisionIds?.includes(decision.id)){
    if(step.alphabeticalOrder)step.alphabeticalOrder={...step.alphabeticalOrder,decision};
    (step.decisionIds??=[]).push(decision.id);
    const cited=new Set(step.advancedExplanation?.match(/P-\d+(?:\.\d+)+/g));
    // A verified count may already have its own Why control. Keep its rule
    // there, while explaining its effect on this particular alphabetical key.
    for(const earlier of existingSteps)
      for(const rule of earlier.advancedExplanation?.match(/P-14\.2\.[12]\b/g)??[])cited.add(rule);
    const references=decision.rule.split("; ").filter(rule=>!cited.has(rule));
    step.advancedExplanation=[step.advancedExplanation,decision.explanation[language],
      references.length?`IUPAC ${references.join("; ")}.`:""].filter(Boolean).join(" ");
  }
  return decision;
}
