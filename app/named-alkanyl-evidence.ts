import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { NameComponent } from "./compositional-name-model.ts";
import { IUPAC_ROOTS, englishIupacRoot } from "./iupac-prefixes.ts";

const stems=new Map<string,number>();
for(let n=1;n<IUPAC_ROOTS.length;n++){
  const root=IUPAC_ROOTS[n]!;
  stems.set(root,n);stems.set(englishIupacRoot(root),n);
}

/** Interpret a written acyclic, unbranched alkanyl prefix. The free-valence
 * position belongs to this chain, independently of its enclosing attachment. */
export function namedAlkanylEvidence(graph: GeneratedMolecule, component: NameComponent) {
  const text=component.text;
  let size=0, position=1, token:{start:number;end:number}|undefined;
  const explicit=/^([a-z]+)an-(\d+)-(?:yl|il)$/.exec(text);
  const implicit=/^([a-z]+?)(?:yl|il)$/.exec(text);
  if(explicit){
    const stem=explicit[1]!;
    size=stems.get(stem)??0;position=Number(explicit[2]);
    const start=component.start+stem.length+3;
    token={start,end:start+explicit[2]!.length};
  } else if(implicit)size=stems.get(implicit[1]!)??0;
  if(!size||position<1||position>size||component.atomIds.length!==size)return;
  const ids=new Set(component.atomIds);
  if(ids.size!==size||[...ids].some(id=>graph.atoms.find(a=>a.id===id)?.element!=="C"))return;
  const internal=graph.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b));
  const boundary=graph.bonds.filter(([a,b])=>ids.has(a)!==ids.has(b));
  const sameEdge=(a:number,b:number,x:number,y:number)=>a===x&&b===y||a===y&&b===x;
  if(internal.length!==size-1||boundary.length!==1||[...internal,...boundary].some(([, ,o])=>(o??1)!==1)
    || [...internal,...boundary].some(([a,b])=>!component.bondIds.some(([x,y])=>sameEdge(a,b,x,y)))
    || component.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>sameEdge(a,b,x,y))))return;
  const root=ids.has(boundary[0]![0])?boundary[0]![0]:boundary[0]![1];
  const paths:number[][]=[];
  const walk=(path:number[])=>{
    if(path.length===size){if(path[position-1]===root)paths.push(path);return;}
    const last=path.at(-1)!;
    for(const [a,b] of internal){const next=a===last?b:b===last?a:undefined;
      if(next!==undefined&&!path.includes(next))walk([...path,next]);}
  };
  for(const id of ids)walk([id]);
  if(!paths.length)return;
  return {paths,root,position,token,attachment:boundary[0]!,
    numbering:paths[0]!.map((id,i):[number,number]=>[id,i+1])};
}

export function withNamedAlkanylEvidence(graph:GeneratedMolecule, components:NameComponent[]):NameComponent[]{
  return components.map(component=>{
    const proof=namedAlkanylEvidence(graph,component);
    if(!proof)return component;
    return {...component,internalNumbering:proof.numbering,
      equivalentInternalNumberings:proof.paths.map(path=>path.map((id,i):[number,number]=>[id,i+1])),
      ...(proof.token?{scopedWrittenLocants:[{...proof.token,atomId:proof.root,locant:proof.position}]}:{})};
  });
}

/** Recognize the supported simple-side-chain naming grammar without relying
 * on mutable numbering or atom claims. */
export function isSubstitutedAlkanylName(text:string):boolean {
  const match=/^(\d+)-([a-z]+(?:-\d+-(?:yl|il))?)$/.exec(text);
  if(!match)return false;
  const tail=match[2]!;
  for(let split=1;split<tail.length;split++){
    const side=/^([a-z]+?)(?:yl|il)$/.exec(tail.slice(0,split));
    const base=/^([a-z]+?)(?:an-(\d+)-)?(?:yl|il)$/.exec(tail.slice(split));
    if(side && base && stems.has(side[1]!) && stems.has(base[1]!))return true;
  }
  return false;
}

/** Verify a substitutive construction such as 2-methylpropyl. The written
 * parent and side chain, rather than branching alone, establish its class. */
function substitutedAlkanylPaths(graph:GeneratedMolecule, component:NameComponent):number[][] {
  const match=/^(\d+)-[a-z]+$|^(\d+)-[a-z]+-\d+-(?:yl|il)$/.exec(component.text);
  if(!match)return [];
  const position=Number(match[1]??match[2]);
  // Try every stem split and accept only a graph-verified simple side chain
  // and an independently numbered parent chain.
  const tail=component.text.slice(String(position).length+1);
  const ids=new Set(component.atomIds);
  const boundary=graph.bonds.filter(([a,b])=>ids.has(a)!==ids.has(b));
  const internal=graph.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b));
  const hasEdge=(a:number,b:number,x:number,y:number)=>a===x&&b===y||a===y&&b===x;
  if(ids.size!==component.atomIds.length||[...ids].some(id=>graph.atoms.find(a=>a.id===id)?.element!=="C")
    ||internal.length!==ids.size-1||boundary.length!==1
    ||[...internal,...boundary].some(([, ,order])=>(order??1)!==1)
    ||component.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>hasEdge(a,b,x,y)))
    ||[...internal,...boundary].some(([a,b])=>!component.bondIds.some(([x,y])=>hasEdge(a,b,x,y))))return [];
  const root=ids.has(boundary[0]![0])?boundary[0]![0]:boundary[0]![1];
  const validPaths:number[][]=[];
  for(let split=1;split<tail.length;split++){
    const sideText=tail.slice(0,split),baseText=tail.slice(split);
    const sideStem=/^([a-z]+?)(?:yl|il)$/.exec(sideText)?.[1];
    const base=/^([a-z]+?)(?:an-(\d+)-)?(?:yl|il)$/.exec(baseText);
    const sideSize=sideStem&&stems.get(sideStem),baseSize=base?stems.get(base[1]!):undefined;
    if(!sideSize||!baseSize||sideSize+baseSize!==ids.size||position<1||position>baseSize)continue;
    const free=base?.[2]?Number(base[2]):1;
    if(free<1||free>baseSize)continue;
    const paths:number[][]=[];
    const walk=(path:number[])=>{
      if(path.length===baseSize){if(path[free-1]===root)paths.push(path);return;}
      const last=path.at(-1)!;
      for(const [a,b,o] of graph.bonds){const next=a===last?b:b===last?a:undefined;
        if((o??1)===1&&next!==undefined&&ids.has(next)&&!path.includes(next))walk([...path,next]);}
    };
    for(const id of ids)walk([id]);
    for(const path of paths){
      const sideIds=component.atomIds.filter(id=>!path.includes(id));
      const sideBoundary=graph.bonds.filter(([a,b])=>sideIds.includes(a)!==sideIds.includes(b));
      if(sideBoundary.length!==1||!sideBoundary[0]!.includes(path[position-1]!))continue;
      const sideRoot=sideIds.find(id=>id===sideBoundary[0]![0]||id===sideBoundary[0]![1]);
      const sideComponent={...component,text:sideText,start:0,atomIds:sideIds,bondIds:graph.bonds.filter(([a,b])=>sideIds.includes(a)||sideIds.includes(b)).map(([a,b]):[number,number]=>[a,b])};
      const proof=namedAlkanylEvidence(graph,sideComponent);
      if(proof&&proof.root===sideRoot&&proof.position===1
        &&path.every(id=>graph.atoms.find(a=>a.id===id)?.element==="C"))validPaths.push(path);
    }
  }
  return validPaths;
}

export function namedSubstitutedAlkanyl(graph:GeneratedMolecule, component:NameComponent):boolean {
  return substitutedAlkanylPaths(graph,component).length>0;
}

export function verifiedSubstitutedAlkanylLocant(graph:GeneratedMolecule, component:NameComponent,
  written:NonNullable<NameComponent["scopedWrittenLocants"]>[number], name:string):boolean {
  const match=/^(\d+)-/.exec(component.text);
  if(!match || name.slice(component.start,component.end)!==component.text
    || written.start!==component.start || written.end!==component.start+match[1].length
    || name.slice(written.start,written.end)!==match[1] || written.locant!==Number(match[1]))return false;
  const numbering=component.scopedInternalNumbering;
  const paths=substitutedAlkanylPaths(graph,component);
  const matches=(map:readonly (readonly [number,number])[],path:readonly number[])=>
    map.length===path.length && path.every((id,i)=>map.filter(([atom,n])=>atom===id&&n===i+1).length===1);
  if(!numbering || !paths.some(path=>path[written.locant-1]===written.atomId && matches(numbering,path)))return false;
  if(component.internalNumbering && !paths.some(path=>matches(component.internalNumbering!,path)))return false;
  if(component.equivalentInternalNumberings){
    const supplied=component.equivalentInternalNumberings;
    if(supplied.length!==paths.length || !paths.every(path=>supplied.filter(map=>matches(map,path)).length===1))return false;
  }
  return true;
}

/** Reconstruct the proof from the graph; supplied numbering arrays are claims. */
export function verifiedScopedAlkanylLocant(graph:GeneratedMolecule, component:NameComponent,
  written:NonNullable<NameComponent["scopedWrittenLocants"]>[number], name:string):boolean {
  const proof=namedAlkanylEvidence(graph,component);
  if(!proof?.token || name.slice(component.start,component.end)!==component.text
    || written.start!==proof.token.start || written.end!==proof.token.end
    || name.slice(written.start,written.end)!==String(proof.position)
    || written.locant!==proof.position || written.atomId!==proof.root) return false;
  const matches=(numbering:readonly (readonly [number,number|string])[],path:readonly number[])=>
    numbering.length===path.length && path.every((id,i)=>numbering.filter(([a,n])=>a===id&&n===i+1).length===1);
  const equivalents=component.equivalentInternalNumberings;
  return !!component.internalNumbering && proof.paths.some(path=>matches(component.internalNumbering!,path))
    && !!equivalents?.length && equivalents.length===proof.paths.length
    && proof.paths.every(path=>equivalents.filter(map=>matches(map,path)).length===1);
}

/** Retained simple names must agree with the rooted molecular graph. */
export function retainedSimpleAlkanyl(graph:GeneratedMolecule, component:NameComponent):"P-29.6.1"|"P-29.6.2.2"|undefined {
  const aliases:Record<string,string>={"tert-butyl":"tert","terc-butil":"tert",isopropyl:"iso",isopropil:"iso"};
  const kind=aliases[component.text];if(!kind)return;
  if(kind==="iso"){
    const proof=namedAlkanylEvidence(graph,{...component,text:"propan-2-yl"});
    return proof?.position===2?"P-29.6.2.2":undefined;
  }
  const ids=new Set(component.atomIds);
  const inner=graph.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b));
  const boundary=graph.bonds.filter(([a,b])=>ids.has(a)!==ids.has(b));
  const edge=(a:number,b:number,x:number,y:number)=>a===x&&b===y||a===y&&b===x;
  if(ids.size!==4||component.atomIds.length!==4||[...ids].some(id=>graph.atoms.find(a=>a.id===id)?.element!=="C")
    ||inner.length!==3||boundary.length!==1||[...inner,...boundary].some(([, ,o])=>(o??1)!==1)
    ||!component.bondIds.some(([a,b])=>edge(a,b,boundary[0]![0],boundary[0]![1]))
    ||component.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>edge(a,b,x,y))))return;
  const root=ids.has(boundary[0]![0])?boundary[0]![0]:boundary[0]![1];
  return inner.filter(([a,b])=>a===root||b===root).length===3?"P-29.6.1":undefined;
}
