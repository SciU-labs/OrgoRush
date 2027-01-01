import type { GeneratedMolecule } from "./name-to-molecule.ts";
import { substituentAttachmentExplanation } from "./hydroxy-pedagogy.ts";
import type { NameComponent, ValidatedNameDerivation } from "./validated-name-derivation.ts";
import type { PedagogicalDecision } from "./pedagogical-decision-model.ts";
import type { PedagogicalNameInventory, NameComponentBinding } from "./pedagogical-name-inventory.ts";
import type { StructuralDerivation } from "./structural-derivation.ts";
import { namedAlkanylEvidence, namedSubstitutedAlkanyl, retainedSimpleAlkanyl } from "./named-alkanyl-evidence.ts";

type Profile = "blue-book-2013" | "iupac-1979-legacy";
const edgeKey = (a:number,b:number) => `${Math.min(a,b)}:${Math.max(a,b)}`;

function verifiedEdgeSet(graph:GeneratedMolecule) {
  return new Set(graph.bonds.map(([a,b])=>edgeKey(a,b)));
}

type CompositionClass = "simple" | "compound" | "complex";

/** Recognize a retained simple prefix only when its name and graph agree. */
export function retainedSimpleAlkoxy(graph:GeneratedMolecule,atomIds:readonly number[],attachments:readonly (readonly [number,number])[],name:string):boolean {
  const text=name.toLowerCase().replace(/^(?:\d+(?:,\d+)*-|n-)/,'').replace(/^[([]|[)\]]$/g,'');
  const sizes:Record<string,number>={methoxy:1,metoxi:1,ethoxy:2,etoxi:2,propoxy:3,propoxi:3,butoxy:4,butoxi:4,
    'tert-butoxy':4,'terc-butoxi':4,phenoxy:6,fenoxi:6};
  const size=sizes[text];if(!size)return false;
  const ids=new Set(atomIds);if(ids.size!==atomIds.length||ids.size!==size+1)return false;
  const atom=(id:number)=>graph.atoms.find(a=>a.id===id);
  if(atomIds.some(id=>!atom(id)))return false;
  const oxy=atomIds.filter(id=>atom(id)?.element==='O');
  if(oxy.length!==1||atomIds.filter(id=>(atom(id)?.element??'C')==='C').length!==size)return false;
  const oxygen=oxy[0]!,boundary=attachments.filter(([a,b])=>ids.has(a)!==ids.has(b));
  if(boundary.length!==1||!boundary.some(([a,b])=>(a===oxygen||b===oxygen)
    &&graph.bonds.some(([x,y,order])=>(order??1)===1&&(a===x&&b===y||a===y&&b===x))))return false;
  const internal=graph.bonds.filter(([a,b])=>ids.has(a)&&ids.has(b));
  if(internal.some(([, ,order])=>(order??1)!==1)&&!['phenoxy','fenoxi'].includes(text))return false;
  const neighbours=internal.flatMap(([a,b])=>a===oxygen?[b]:b===oxygen?[a]:[]);
  if(neighbours.length!==1)return false;
  const carbon=atomIds.filter(id=>id!==oxygen),carbonSet=new Set(carbon);
  const edges=internal.filter(([a,b])=>carbonSet.has(a)&&carbonSet.has(b));
  if(['phenoxy','fenoxi'].includes(text))return edges.length===6&&(graph.rings??[]).some(r=>r.kind==='aromatic'&&r.atomIds.length===6&&r.atomIds.every(id=>carbonSet.has(id)));
  if(edges.length!==size-1)return false;
  const degree=(id:number)=>edges.filter(([a,b])=>a===id||b===id).length;
  if(text.startsWith('tert-')||text.startsWith('terc-'))return degree(neighbours[0]!)===3&&carbon.filter(id=>degree(id)===1).length===3;
  return carbon.every(id=>degree(id)<=2)&&(size===1||degree(neighbours[0]!)===1);
}

/** An amino parent bearing a verified simple alkyl group is a compound
 * construction. The alkyl unit retains its own classification. */
export function namedSubstitutedAmino(graph:GeneratedMolecule,component:NameComponent,children:readonly NameComponent[]):boolean {
  const alkyl=children.find(c=>retainedSimpleAlkanyl(graph,c)||namedAlkanylEvidence(graph,c));
  const amino=children.find(c=>c.text==="amino" && c.atomIds.length===1
    && graph.atoms.find(a=>a.id===c.atomIds[0])?.element==="N");
  if(!alkyl||!amino||component.text.replace(/^\d+-/,"").replace(/^[[(]|[)\]]$/g,"")!==alkyl.text+"amino"
    ||component.atomIds.length!==alkyl.atomIds.length+1
    ||!alkyl.atomIds.every(id=>component.atomIds.includes(id))||!component.atomIds.includes(amino.atomIds[0]!))return false;
  const nitrogen=amino.atomIds[0]!;
  const boundary=graph.bonds.filter(([a,b])=>component.atomIds.includes(a)!==component.atomIds.includes(b));
  return boundary.length===1 && boundary[0]!.includes(nitrogen)
    &&graph.bonds.some(([a,b,o])=>(o??1)===1 && (a===nitrogen&&alkyl.atomIds.includes(b)||b===nitrogen&&alkyl.atomIds.includes(a)));
}

/** Classify rooted graph regions by the groups attached to their parent unit.
 * Ambiguous or unsupported cyclic cores are deliberately left unclassified. */
export function classifyRegion(graph:GeneratedMolecule, atomIds:readonly number[], attachmentBonds:readonly (readonly [number,number])[],
  retainedUnits:readonly (readonly number[])[]=[], constructions:readonly {atomIds:readonly number[];type:CompositionClass}[]=[]):CompositionClass | undefined {
  const region=new Set(atomIds);
  const adjacent=(id:number,allowed:Set<number>)=>graph.bonds.flatMap(([a,b])=>a===id&&allowed.has(b)?[b]:b===id&&allowed.has(a)?[a]:[]);
  const roots=new Set(attachmentBonds.flatMap(([a,b])=>region.has(a)&&!region.has(b)?[a]:region.has(b)&&!region.has(a)?[b]:[]));
  if(!roots.size)return;
  const seen=new Set<number>(),groups:{atoms:Set<number>;root:number}[]=[];
  for(const root of roots){
    if(seen.has(root))return;
    const atoms=new Set([root]),queue=[root];seen.add(root);
    while(queue.length){for(const next of adjacent(queue.pop()!,region))if(!seen.has(next)){seen.add(next);atoms.add(next);queue.push(next);}}
    groups.push({atoms,root});
  }
  if(seen.size!==region.size)return;
  const classify=(atoms:Set<number>,root:number):CompositionClass|undefined=>{
    const named=constructions.find(unit=>unit.atomIds.length===atoms.size&&unit.atomIds.every(id=>atoms.has(id)));
    if(named)return named.type;
    if(retainedUnits.some(unit=>unit.length===atoms.size&&unit.every(id=>atoms.has(id))))return "simple";
    const rings=(graph.rings??[]).filter(ring=>ring.atomIds.every(id=>atoms.has(id)));
    let core:Set<number>;
    if(rings.length){
      if(rings.length!==1)return;
      core=new Set(rings[0]!.atomIds);
      if(!core.has(root)){
        const links=adjacent(root,atoms).filter(id=>core.has(id));
        if(links.length!==1||graph.atoms.find(atom=>atom.id===root)?.element!=="O")return;
        core.add(root);
      }
    } else {
      const edgeCount=graph.bonds.filter(([a,b])=>atoms.has(a)&&atoms.has(b)).length;
      if(edgeCount!==atoms.size-1)return;
      const element=graph.atoms.find(atom=>atom.id===root)?.element;
      if(element!=="C")core=new Set([root]);
      else {
        // The free valence can be internal to a parent hydride. Enumerate
        // chains containing the attachment atom in either direction.
        const paths:number[][]=[];
        const walk=(id:number,path:number[])=>{paths.push(path);
          for(const n of adjacent(id,atoms).filter(n=>!path.includes(n)
            &&graph.atoms.find(atom=>atom.id===n)?.element==="C"))walk(n,[...path,n]);};
        for(const id of atoms)if(graph.atoms.find(atom=>atom.id===id)?.element==="C")walk(id,[id]);
        const candidates=paths.filter(path=>path.includes(root));
        if(!candidates.length)return;
        const longest=Math.max(...candidates.map(path=>path.length));
        const best=candidates.filter(path=>path.length===longest);
        // Different longest cores can imply different constructions. Avoid
        // choosing a chemical preference from atom order.
        const signatures=best.map(path=>[...atoms].filter(id=>!path.includes(id)).length);
        if(new Set(signatures).size!==1)return;
        core=new Set(best[0]!);
      }
    }
    const pending=new Set([...atoms].filter(id=>!core.has(id))),children:CompositionClass[]=[];
    while(pending.size){
      const seed=pending.values().next().value as number,part=new Set([seed]),queue=[seed];pending.delete(seed);
      while(queue.length)for(const n of adjacent(queue.pop()!,pending)){pending.delete(n);part.add(n);queue.push(n);}
      const boundary=[...part].flatMap(id=>adjacent(id,core).map(()=>id));
      if(boundary.length!==1)return;
      const child=classify(part,boundary[0]!);if(!child)return;children.push(child);
    }
    return children.some(child=>child!=="simple")?"complex":children.length?"compound":"simple";
  };
  const classes=groups.map(group=>classify(group.atoms,group.root));
  return classes.every(type=>type&&type===classes[0])?classes[0]:undefined;
}

function validAtoms(ids:readonly number[],graph:GeneratedMolecule) {
  const known=new Set(graph.atoms.map(atom=>atom.id));
  return ids.length>0&&new Set(ids).size===ids.length&&ids.every(id=>known.has(id));
}

function validBonds(ids:readonly (readonly [number,number])[],edges:ReadonlySet<string>) {
  return ids.every(([a,b])=>edges.has(edgeKey(a,b)));
}

function attachmentEvidence(component:NameComponent,owner:NameComponent,graph:GeneratedMolecule,edges:ReadonlySet<string>) {
  if(!validAtoms(component.atomIds,graph)||!validBonds(component.bondIds,edges))return [] as [number,number][];
  const explicit=component.attachmentBonds??[];
  if(explicit.length) {
    if(!validBonds(explicit,edges)||explicit.some(([a,b])=>!component.atomIds.includes(a)&&!component.atomIds.includes(b)))return [];
    return [...new Map(explicit.map(([a,b])=>[edgeKey(a,b),[a,b] as [number,number]])).values()];
  }
  const atoms=new Set(component.atomIds),ownerAtoms=new Set(owner.atomIds);
  return graph.bonds.filter(([a,b])=>atoms.has(a)&&ownerAtoms.has(b)&&!atoms.has(b)
    ||atoms.has(b)&&ownerAtoms.has(a)&&!atoms.has(a)).map(([a,b])=>[a,b] as [number,number]);
}

function describeAtoms(component:NameComponent,graph:GeneratedMolecule,language:"en"|"es") {
  const ids=new Set(component.atomIds);
  // An acyloxy group attaches through its single-bonded oxygen. Require
  // the carbonyl and the actual external attachment before describing it.
  const element=(id:number)=>graph.atoms.find(a=>a.id===id)?.element;
  const acylO=component.atomIds.find(o=>element(o)==="O"&&graph.bonds.some(([a,b,order])=>
    (order??1)===1&&(a===o&&!ids.has(b)||b===o&&!ids.has(a)))
    &&graph.bonds.some(([a,b,order])=>(order??1)===1&&(a===o||b===o)
      &&element(a===o?b:a)==="C"&&graph.bonds.some(([x,y,n])=>(n??1)===2
        &&(x===(a===o?b:a)&&element(y)==="O"||y===(a===o?b:a)&&element(x)==="O"))));
  if(acylO!==undefined){
    const carbons=component.atomIds.filter(id=>element(id)==="C").length;
    return language==="en"?`a ${carbons}-carbon acyloxy group attached through oxygen`
      :`un grupo aciloxi de ${carbons} carbono${carbons===1?"":"s"} unido mediante oxígeno`;
  }
  const ring=(graph.rings??[]).find(item=>item.atomIds.length>=3&&item.atomIds.every(id=>ids.has(id)));
  if(ring?.kind==="aromatic")return language==="en"?"an aromatic ring unit":"una unidad de anillo aromático";
  if(ring)return language==="en"?"a ring unit":"una unidad de anillo";
  const carbons=component.atomIds.filter(id=>graph.atoms.find(atom=>atom.id===id)?.element==="C").length;
  const hetero=component.atomIds.map(id=>graph.atoms.find(atom=>atom.id===id)?.element).filter(element=>element!==undefined&&element!=="C");
  if(hetero.length)return language==="en"?`a ${carbons}-carbon group containing ${[...new Set(hetero)].join(", ")}`
    :`un grupo de ${carbons} carbono${carbons === 1 ? "" : "s"} que contiene ${[...new Set(hetero)].join(", ")}`;
  return language==="en"?`a ${carbons}-carbon group`:`un grupo de ${carbons} carbono${carbons === 1 ? "" : "s"}`;
}

function displayedComponentName(text:string,language:"en"|"es") {
  if(language==="en")return text;
  return text.replace(/acetyloxy/g,"acetiloxi").replace(/hydroxy/g,"hidroxi").replace(/trifluoromethyl/g,"trifluorometil").replace(/diethyl/g,"dietil")
    .replace(/dimethyl/g,"dimetil").replace(/methyl/g,"metil").replace(/ethyl/g,"etil")
    .replace(/phenoxy/g,"fenoxi").replace(/phenyl/g,"fenil").replace(/propyl/g,"propil")
    .replace(/butyl/g,"butil").replace(/chloro/g,"cloro").replace(/bromo/g,"bromo")
    .replace(/fluoro/g,"fluoro").replace(/iodo/g,"yodo");
}

function makeBindings(ids:ReadonlySet<string>,inventory:PedagogicalNameInventory):NameComponentBinding[] {
  return inventory.components.filter(item=>ids.has(item.id)&&item.evidence==="available"
    &&["identity","locants","multiplicity"].includes(item.aspect))
    .map(({id,start,end,numberingScope,aspect})=>({id,start,end,numberingScope,aspect}));
}

function isResidualCoreComponent(component:NameComponent,owner:NameComponent,siblings:readonly NameComponent[],
  graph:GeneratedMolecule):boolean {
  const ownerAtoms=new Set(owner.atomIds),atoms=new Set(component.atomIds);
  const componentRings=(graph.rings??[]).filter(ring=>ring.atomIds.length>=3&&ring.atomIds.every(id=>atoms.has(id))
    &&ring.atomIds.every(id=>ownerAtoms.has(id)));
  return componentRings.some(ring=>!siblings.some(sibling=>sibling!==component
    &&ring.atomIds.every(id=>sibling.atomIds.includes(id))));
}

/** Build graph-backed, recursive prefix decisions only when a reconciled
 * component tree supplies exact name spans and attachment evidence. */
export function deriveSubstituentCompositionDecisions(input:{graph:GeneratedMolecule;derivation:ValidatedNameDerivation;
  inventory:PedagogicalNameInventory;profile:Profile;language:"en"|"es"}):PedagogicalDecision[] {
  const {graph,derivation,inventory,profile,language}=input;
  // The rules below are Blue Book 2013 recommendations. No unverified 1979
  // equivalent is inferred from the selected language or displayed spelling.
  if(profile!=="blue-book-2013"||inventory.sourceName!==derivation.name)return [];
  const edges=verifiedEdgeSet(graph),byId=new Map(derivation.components.map(component=>[component.id,component]));
  if(byId.size!==derivation.components.length)return [];
  const retainedUnits=derivation.components.flatMap(component=>{
    const owner=component.parentId?byId.get(component.parentId):undefined;
    return owner&&retainedSimpleAlkoxy(graph,component.atomIds,attachmentEvidence(component,owner,graph,edges),component.text)?[component.atomIds]:[];
  });
  const constructions=derivation.components.flatMap<{atomIds:number[];type:CompositionClass}>(component=>{
    if(retainedSimpleAlkanyl(graph,component))return [{atomIds:component.atomIds,type:"simple" as const}];
    if(namedAlkanylEvidence(graph,component))return [{atomIds:component.atomIds,type:"simple" as const}];
    if(namedSubstitutedAlkanyl(graph,component))return [{atomIds:component.atomIds,type:"compound" as const}];
    return [];
  });
  for(const component of derivation.components) {
    const children=derivation.components.filter(c=>c.parentId===component.id);
    if(namedSubstitutedAmino(graph,component,children))
      constructions.push({atomIds:component.atomIds,type:"compound"});
  }
  const exactNameIds=new Set(inventory.components.filter(item=>item.role==="substituent"||item.role==="prefix")
    .filter(item=>item.aspect==="identity"&&item.evidence==="available"&&item.start>=0&&item.end<=inventory.name.length
      &&inventory.name.slice(item.start,item.end)===item.text).map(item=>item.id));
  const roots=derivation.components.filter(component=>component.role==="substituent"&&component.parentId==="parent");
  const decisionById=new Map<string,PedagogicalDecision>(),visiting=new Set<string>();
  const visit=(component:NameComponent):PedagogicalDecision|undefined=>{
    const cached=decisionById.get(component.id);if(cached)return cached;
    if(visiting.has(component.id)||!exactNameIds.has(component.id))return;
    if(/^\d+(?:,\d+)*$/.test(component.text))return; // A locant token is not a substituent group.
    const owner=component.parentId?byId.get(component.parentId):undefined;
    if(!owner)return;
    const siblings=derivation.components.filter(child=>child.parentId===owner.id
      &&(child.role==="substituent"||child.role==="prefix"));
    // Some reconciler trees expose the residual parent unit as a named child
    // (for example the phenoxy ring beside its CF3 substituent). The parent
    // decision already covers that core; it is not an added nested group.
    if(isResidualCoreComponent(component,owner,siblings,graph))return;
    const start=inventory.components.find(item=>item.id===component.id&&item.aspect==="identity");
    // Parent IDs describe compositional containment, not text containment:
    // e.g. “diethyl” precedes “amino” in the written prefix.
    if(!start)return;
    const attachments=attachmentEvidence(component,owner,graph,edges);
    if(!attachments.length)return;
    visiting.add(component.id);
    const directChildren=derivation.components.filter(child=>child.parentId===component.id
      &&(child.role==="substituent"||child.role==="prefix")
      &&!isResidualCoreComponent(child,component,derivation.components.filter(sibling=>sibling.parentId===component.id
        &&(sibling.role==="substituent"||sibling.role==="prefix")),graph));
    const childDecisions=directChildren.map(visit).filter((item):item is PedagogicalDecision=>Boolean(item));
    visiting.delete(component.id);
    const bindingIds=new Set<string>([component.id,...inventory.components.filter(item=>item.dependsOn.includes(component.id)).map(item=>item.id)]);
    const bound=makeBindings(bindingIds,inventory);
    const ids=new Set([...component.atomIds,...attachments.flat(),...childDecisions.flatMap(child=>child.atomIds)]);
    const bonds=new Map<string,[number,number]>();
    const addBond=(a:number,b:number)=>{if(edges.has(edgeKey(a,b)))bonds.set(edgeKey(a,b),[a,b]);};
    for(const [a,b] of [...component.bondIds,...attachments])addBond(a,b);
    for(const child of childDecisions){child.atomIds.forEach(id=>ids.add(id));child.bondIds.forEach(([a,b])=>addBond(a,b));}
    for(const binding of bound){const item=inventory.components.find(candidate=>candidate.id===binding.id&&candidate.aspect===binding.aspect);
      if(item){item.atomIds.forEach(id=>ids.add(id));item.bondIds.forEach(([a,b])=>addBond(a,b));}}
    if(bound.some(binding=>{const item=inventory.components.find(candidate=>candidate.id===binding.id&&candidate.aspect===binding.aspect);
      return !item||item.atomIds.some(id=>!ids.has(id))||item.bondIds.some(([a,b])=>!bonds.has(edgeKey(a,b)));}))return;
    const parentAtoms=new Set(owner.atomIds);
    const externalLocant=component.locant??component.numbering.find(([atomId,locant])=>parentAtoms.has(atomId)&&typeof locant==="number")?.[1];
    const locatedChildren=(lang:"en"|"es")=>childDecisions.map(child=>{
      const childComponent=byId.get(child.id.replace(/^substituent-composition:/,""));
      const locant=childComponent?.locant;
      const nested=child.dependsOn.map(id=>decisionById.get(id)).filter((item):item is PedagogicalDecision=>Boolean(item));
      const nestedText=nested.length?lang==="en"?`, which contains ${nested.map(item=>`“${displayedComponentName(item.result,lang)}”`).join(", ")}`
        :`, que contiene ${nested.map(item=>`«${displayedComponentName(item.result,lang)}»`).join(", ")}`:"";
      const childName=displayedComponentName(child.result,lang);
      return typeof locant==="number"?lang==="en"?`“${childName}” at internal C${locant}${nestedText}`:`«${childName}» en C${locant} interno${nestedText}`
        :`${lang==="en"?`“${childName}”`:`«${childName}»`}${nestedText}`;
    });
    const retainedAlkanylRule=retainedSimpleAlkanyl(graph,component);
    const retained=retainedSimpleAlkoxy(graph,component.atomIds,attachments,component.text);
    const alkanyl=namedAlkanylEvidence(graph,component);
    const substituted=namedSubstitutedAlkanyl(graph,component);
    const type=retainedAlkanylRule||retained||alkanyl?"simple":substituted?"compound":classifyRegion(graph,component.atomIds,attachments,retainedUnits,constructions);
    if(!type)return;
    const rule=retainedAlkanylRule?"P-29.1.1; "+retainedAlkanylRule:retained?"P-63.2.2.2":alkanyl?("P-29.1.1; "+(alkanyl.token?"P-29.3.2.2":"P-29.3.2.1")):type==="complex"?"P-29.1.3; P-29.5.1":type==="compound"?"P-29.1.2; P-29.4.1":"P-29.1.1; P-29.2";
    const explain=(lang:"en"|"es", includeChildren=true)=>{
      const text=displayedComponentName(component.text,lang);
      const attachmentEvidence=owner.id==="parent" ? substituentAttachmentExplanation(component,owner,derivation.components,graph,lang) : undefined;
      if(attachmentEvidence && childDecisions.length && includeChildren) return lang==="en"
        ? `${attachmentEvidence} Its named parts include ${locatedChildren(lang).join(", ")}.`
        : `${attachmentEvidence} Sus componentes nombrados incluyen ${locatedChildren(lang).join(", ")}.`;
      const label=describeAtoms(component,graph,lang);
      const attachment=externalLocant==="N"?(lang==="en"?"at the parent nitrogen":"en el nitrógeno parental")
        :typeof externalLocant==="number"?(lang==="en"?`at ${owner.id==="parent"?"parent":"internal"} C${externalLocant}`:
          `en C${externalLocant} ${owner.id==="parent"?"de la estructura principal":"del sustituyente que lo contiene"}`)
          :(lang==="en"?"through the graph-backed attachment bond":"mediante el enlace de unión identificado en el grafo");
      if(label.endsWith("unido mediante oxígeno")&&lang==="es"&&typeof externalLocant==="number")
        return `El sustituyente «${text}» es ${label.replace(/ unido mediante oxígeno$/,"")}. Se une ${attachment} mediante un átomo de oxígeno.`;
      if(label.endsWith("attached through oxygen")&&lang==="en"&&typeof externalLocant==="number")
        return `The substituent “${text}” is ${label.replace(/ attached through oxygen$/,"")}. It attaches ${attachment} through an oxygen atom.`;
      if(childDecisions.length && includeChildren)return lang==="en"
        ?`The substituent “${text}” is ${label} attached ${attachment}; its named parts include ${locatedChildren(lang).join(", ")}. Together they form this substituent.`
        :`El sustituyente «${text}» es ${label} unido ${attachment}; sus partes denominadas incluyen ${locatedChildren(lang).join(", ")}. Juntas forman este sustituyente.`;
      if(attachments.length>1)return lang==="en"
        ?`The substituent “${text}” is ${label} with ${attachments.length} connections to its containing group ${attachment}.`
        :`El sustituyente «${text}» es ${label} con ${attachments.length} conexiones con el grupo que lo contiene ${attachment}.`;
      return lang==="en"?`The substituent “${text}” is ${label} attached ${attachment}.`
        :`El sustituyente «${text}» es ${label} unido ${attachment}.`;
    };
    const id=`substituent-composition:${component.id}`;
    const decision:PedagogicalDecision={id,kind:component.role==="substituent"?"substituent-recognition":"side-chain-recognition",
      family:"substituent-composition",rule,evidenceSource:"FULL reconciled NameComponent hierarchy, exact name inventory spans, and validated molecular attachment bonds",
      atomIds:[...ids],bondIds:[...bonds.values()],locants:[...(typeof externalLocant==="number"||externalLocant==="N"?[externalLocant]:[])],numberingScope:owner.id,
      result:component.text,nameFragments:[component.text,...childDecisions.flatMap(child=>child.nameFragments)],componentBindings:bound,
      dependsOn:childDecisions.map(child=>child.id),verification:"verified",
      explanation:{en:explain("en"),es:explain("es")},
      localExplanation:{en:explain("en",false),es:explain("es",false)},
      why:{en:retainedAlkanylRule?"P-29.1.1 defines simple groups; "+retainedAlkanylRule+" retains this prefix.":retained?"P-63.2.2.2 treats this retained alkoxy prefix as simple.":type==="simple"?"P-29.1.1 defines simple substituent groups; P-29.2 describes the free valence used to attach the group.":type==="compound"?"P-29.1.2 defines compound substituent groups; P-29.4.1 describes substituent groups formed by substitution.":"P-29.1.3 defines complex substituent groups; P-29.5.1 covers complex groups formed by substitution.",
        es:retainedAlkanylRule?"P-29.1.1 define los grupos simples; "+retainedAlkanylRule+" conserva este prefijo.":retained?"P-63.2.2.2 considera simple este prefijo alcoxi retenido.":type==="simple"?"P-29.1.1 define grupos sustituyentes simples; P-29.2 describe la valencia libre con la que se une el grupo.":type==="compound"?"P-29.1.2 define grupos sustituyentes compuestos; P-29.4.1 describe los grupos sustituyentes formados por sustitución.":"P-29.1.3 define grupos sustituyentes complejos; P-29.5.1 abarca los grupos complejos formados por sustitución."}};
    decisionById.set(component.id,decision);return decision;
  };
  for(const root of roots)visit(root);
  for(const component of derivation.components.filter(item=>item.parentId&&item.parentId!=="parent"
    &&(item.role==="substituent"||item.role==="prefix")))visit(component);
  return [...decisionById.values()];
}

/** Project a chemical decision only after both independently reconciled trees
 * establish the same component and its active written intervals. Decision
 * IDs and dependencies stay in the source tree's semantic namespace. */
export function projectSubstituentCompositionDecisions(input:{
  graph:GeneratedMolecule; source:ValidatedNameDerivation; localized:ValidatedNameDerivation;
  sourceInventory:PedagogicalNameInventory; localizedInventory:PedagogicalNameInventory;
  componentIds:ReadonlyMap<string,string>; decisions:readonly PedagogicalDecision[]; profile:Profile; language:"en"|"es";
}):PedagogicalDecision[] {
  const {graph,source,localized,sourceInventory,localizedInventory,componentIds}=input;
  if(sourceInventory.limitations.length||localizedInventory.limitations.length
    ||sourceInventory.name!==source.name||localizedInventory.name!==localized.name)return [];
  const bases=[...componentIds.keys()].sort((a,b)=>b.length-a.length);
  const mapId=(id:string)=>{
    const base=bases.find(key=>id===key||id.startsWith(key+"."));
    return base===undefined?id:componentIds.get(base)!+id.slice(base.length);
  };
  const mapDecision=(id:string)=>id.startsWith("substituent-composition:")
    ? "substituent-composition:"+mapId(id.slice("substituent-composition:".length)):id;
  const sameSet=(a:readonly string[],b:readonly string[])=>a.length===b.length
    &&new Set(a).size===a.length&&a.every(x=>b.includes(x));
  const atoms=(a:readonly number[])=>a.map(String);
  const bonds=(a:readonly (readonly [number,number])[])=>a.map(([x,y])=>edgeKey(x,y));
  const local=deriveSubstituentCompositionDecisions({graph,derivation:localized,inventory:localizedInventory,
    profile:input.profile,language:input.language});
  const localById=new Map(local.map(d=>[d.id,d]));
  const sourceUnits=new Map(sourceInventory.components.map(c=>[c.id,c]));
  const localUnits=new Map(localizedInventory.components.map(c=>[c.id,c]));
  const projected:PedagogicalDecision[]=[];
  for(const decision of input.decisions){
    const target=localById.get(mapDecision(decision.id));
    if(!target||target.verification!=="verified"||target.rule!==decision.rule
      ||target.numberingScope!==(decision.numberingScope?mapId(decision.numberingScope):undefined)
      ||!sameSet(atoms(target.atomIds),atoms(decision.atomIds))
      ||!sameSet(bonds(target.bondIds),bonds(decision.bondIds))
      ||!sameSet(target.locants.map(String),decision.locants.map(String))
      ||!sameSet(target.dependsOn,decision.dependsOn.map(mapDecision)))continue;
    const bindings=decision.componentBindings??[],targetBindings=target.componentBindings??[];
    if(!bindings.length||!sameSet(bindings.map(b=>mapId(b.id)),targetBindings.map(b=>b.id)))continue;
    const valid=bindings.every(binding=>{
      const a=sourceUnits.get(binding.id),b=localUnits.get(mapId(binding.id));
      if(!a||!b||a.evidence!=="available"||b.evidence!=="available"
        ||binding.start!==a.start||binding.end!==a.end||binding.aspect!==a.aspect||binding.numberingScope!==a.numberingScope
        ||a.role!==b.role||a.aspect!==b.aspect||mapId(a.numberingScope)!==b.numberingScope
        ||source.name.slice(a.start,a.end)!==a.text||localized.name.slice(b.start,b.end)!==b.text
        ||!sameSet(a.locants.map(String),b.locants.map(String))
        ||!sameSet(atoms(a.atomIds),atoms(b.atomIds))||!sameSet(bonds(a.bondIds),bonds(b.bondIds))
        ||!sameSet(a.dependsOn.map(mapId),b.dependsOn))return false;
      return targetBindings.some(t=>t.id===b.id&&t.start===b.start&&t.end===b.end
        &&t.aspect===b.aspect&&t.numberingScope===b.numberingScope);
    });
    if(valid)projected.push({...decision,numberingScope:target.numberingScope,result:target.result,
      nameFragments:target.nameFragments,componentBindings:targetBindings,
      explanation:{...decision.explanation,[input.language]:target.explanation[input.language]},
      ...(decision.localExplanation&&target.localExplanation?{localExplanation:{...decision.localExplanation,
        [input.language]:target.localExplanation[input.language]}}:{})});
  }
  // A parent cannot retain a verified dependency on a rejected projection.
  let supported=projected;
  while(true){
    const ids=new Set(supported.map(d=>d.id));
    const next=supported.filter(d=>d.dependsOn.every(id=>ids.has(id)));
    if(next.length===supported.length)return next;
    supported=next;
  }
}

/** Structural/PARTIAL nomenclature can support local substituent composition
 * without making any claim about the complete active name or FULL status. */
export function deriveStructuralSubstituentCompositionDecisions(input:{graph:GeneratedMolecule;derivation:StructuralDerivation;
  profile:Profile;language:"en"|"es"}):PedagogicalDecision[] {
  if(input.profile!=="blue-book-2013")return [];
  const edges=verifiedEdgeSet(input.graph),decisions:PedagogicalDecision[]=[];
  for(const component of input.derivation.components){
    const local=component.nomenclature;if(!local||!validAtoms(component.atomIds,input.graph))continue;
    const ringLocants=new Map(local.numbering);
    const atoms=new Set([...component.atomIds,...local.substituents.flatMap(item=>item.atomIds)]);
    const bonds=new Map<string,[number,number]>();
    for(const [a,b] of [...component.bondIds,...local.attachmentBondIds,...local.substituents.flatMap(item=>item.bondIds)])
      if(edges.has(edgeKey(a,b)))bonds.set(edgeKey(a,b),[a,b]);
    if(!validBonds(component.bondIds,edges)||!validBonds(local.attachmentBondIds,edges)
      ||local.substituents.some(item=>!validAtoms(item.atomIds,input.graph)||!validBonds(item.bondIds,edges)))continue;
    const rows=local.substituents.map(item=>{
      const attachment=item.bondIds.find(([a,b])=>item.atomIds.includes(a)!==item.atomIds.includes(b));
      const ringAtom=attachment?.find(id=>ringLocants.has(id));
      return attachment&&ringAtom&&ringLocants.get(ringAtom)===item.position?item:undefined;
    });
    if(rows.some(item=>!item))continue;
    const name= input.language==="en"?local.name:local.nameEs;
    const composition=rows.length?rows.map(item=>`${input.language==="en"?"C":"C"}${item!.position}: ${input.language==="en"?item!.name:item!.nameEs}`).join(input.language==="en"?", ":", ")
      :input.language==="en"?"no nested substituents":"sin sustituyentes anidados";
    const retained=retainedSimpleAlkoxy(input.graph,[...atoms],local.attachmentBondIds,local.name);
    const retainedUnits=local.substituents.filter(item=>retainedSimpleAlkoxy(input.graph,item.atomIds,item.bondIds,item.name)).map(item=>item.atomIds);
    const type=retained?"simple":classifyRegion(input.graph,[...atoms],local.attachmentBondIds,retainedUnits);
    if(!type)continue;
    const rule=retained?"P-63.2.2.2":type==="complex"?"P-29.1.3; P-29.5.1":type==="compound"?"P-29.1.2; P-29.4.1":"P-29.1.1; P-29.2";
    const explain=(lang:"en"|"es")=>{
      const localName=lang==="en"?local.name:local.nameEs;
      const contents=rows.length?rows.map(item=>`C${item!.position}: ${lang==="en"?item!.name:item!.nameEs}`).join(lang==="en"?", ":", ")
        :lang==="en"?"no nested substituents":"sin sustituyentes anidados";
      return lang==="en"?`The local ${local.connection} substituent “${localName}” is attached through its mapped atom; its verified nested groups are ${contents}.`
        :`El sustituyente local ${local.connection} «${localName}» se une mediante el átomo mapeado; sus grupos anidados verificados son ${contents}.`;
    };
    const atomIds=[...atoms,...local.attachmentBondIds.flat()];
    const decision:PedagogicalDecision={id:`substituent-composition:${component.id}`,kind:"substituent-recognition",family:"substituent-composition",
      rule,evidenceSource:"structural local substituent nomenclature mapped to the molecular graph; complete name remains unverified",
      atomIds:[...new Set(atomIds)],bondIds:[...bonds.values()],locants:rows.map(item=>item!.position),numberingScope:component.id,
      result:name,nameFragments:[name,...local.substituents.map(item=>input.language==="en"?item.name:item.nameEs)],dependsOn:[],
      verification:"verified",explanation:{en:explain("en"),es:explain("es")},
      why:{en:retained?"P-63.2.2.2 treats this retained alkoxy prefix as simple.":type==="complex"?"P-29.1.3 and P-29.5.1 describe complex groups formed by substitution.":type==="compound"?"P-29.1.2 and P-29.4.1 describe compound substituents formed by adding substituent groups to a substituent parent.":"P-29.1.1 and P-29.2 describe a simple substituent group and the attachment valence used in its name.",
        es:retained?"P-63.2.2.2 considera simple este prefijo alcoxi retenido.":type==="complex"?"P-29.1.3 y P-29.5.1 describen grupos complejos formados por sustitución.":type==="compound"?"P-29.1.2 y P-29.4.1 describen los sustituyentes compuestos formados al añadir grupos a una estructura sustituyente principal.":"P-29.1.1 y P-29.2 describen un grupo sustituyente simple y la valencia de unión usada en su nombre."}};
    decisions.push(decision);
  }
  return decisions;
}
