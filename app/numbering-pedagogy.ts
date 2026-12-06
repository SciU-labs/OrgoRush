import type { PedagogicalDecision } from './pedagogical-decision-model.ts';
import type { GeneratedMolecule } from './name-to-molecule.ts';
import type { NameComponent } from './compositional-name-model.ts';

/** A comparison is local to a numbering scope; it never establishes FULL. */
export type NumberingComparisonEvidence = {
  scope: 'parent' | 'substituent' | 'ring' | 'heteroatom';
  criterion: 'principal-function' | 'multiple-bonds' | 'substituent-groups';
  selectedLocants: readonly number[];
  alternativeLocants: readonly number[];
  comparison: -1 | 0 | 1;
  locantAtoms: readonly (readonly [number, number])[];
  /** For multiple-bond comparisons, each pair maps the named bond locant to its graph bond. */
  locantBonds?: readonly (readonly [number, number, number])[];
  /** For prefix comparisons, maps each named locant to its real parent-to-substituent bond. */
  attachmentBonds?: readonly (readonly [number, number, number])[];
  numberingMap: readonly (readonly [number, number])[];
  scopeAtomIds: readonly number[];
};

export function numberingDecision(input: { evidence: NumberingComparisonEvidence; graph: GeneratedMolecule;
  profile: 'blue-book-2013' | 'iupac-1979-legacy' }): PedagogicalDecision | undefined {
  const {evidence:e,graph,profile}=input;
  if (profile !== 'blue-book-2013' || e.scope !== 'parent'
    || !e.selectedLocants.length || e.selectedLocants.length !== e.alternativeLocants.length
    || e.selectedLocants.some(n=>!Number.isInteger(n)||n<1) || e.alternativeLocants.some(n=>!Number.isInteger(n)||n<1)) return;
  if (!e.scopeAtomIds.length || new Set(e.scopeAtomIds).size !== e.scopeAtomIds.length
    || e.numberingMap.length !== e.scopeAtomIds.length
    || new Set(e.numberingMap.map(([id])=>id)).size !== e.scopeAtomIds.length
    || new Set(e.numberingMap.map(([,n])=>n)).size !== e.numberingMap.length
    || e.numberingMap.some(([id,n])=>!e.scopeAtomIds.includes(id)||!graph.atoms.some(a=>a.id===id)||!Number.isInteger(n)||n<1)
    || e.locantAtoms.some(([id,n])=>!e.numberingMap.some(([atom,locant])=>atom===id&&locant===n))) return;
  const ordered=[...e.numberingMap].sort((a,b)=>a[1]-b[1]);
  if (ordered.some(([id,n],i)=>n!==i+1 || (i>0 && !graph.bonds.some(([a,b])=>
    a===ordered[i-1][0]&&b===id || b===ordered[i-1][0]&&a===id)))) return;
  const selected=[...e.selectedLocants].sort((a,b)=>a-b), alternative=[...e.alternativeLocants].sort((a,b)=>a-b);
  const comparison=Math.sign(selected.find((n,i)=>n!==alternative[i])! - alternative[selected.findIndex((n,i)=>n!==alternative[i])]);
  const actual=Number.isNaN(comparison)?0:comparison;
  if (actual !== e.comparison || actual > 0 || e.locantAtoms.length !== selected.length
    || e.locantAtoms.some(([id,n])=>!graph.atoms.some(a=>a.id===id)||!selected.includes(n))
    || [...e.locantAtoms].map(([,n])=>n).sort((a,b)=>a-b).some((n,i)=>n!==selected[i])) return;
  if(e.criterion==='multiple-bonds'){
    if(e.scopeAtomIds.some(id=>!graph.atoms.some(a=>a.id===id))||e.locantBonds?.length!==selected.length)return;
    if(e.locantBonds.some(([a,b,locant])=>{
      const bond=graph.bonds.find(([x,y])=>x===a&&y===b||x===b&&y===a);
      return !bond||(bond[2]??1)<2||!e.scopeAtomIds.includes(a)||!e.scopeAtomIds.includes(b)
        ||!selected.includes(locant)||!e.numberingMap.some(([id,n])=>id===a&&n===locant);
    }))return;
  }
  if(e.criterion==='substituent-groups'&&e.locantAtoms.some(([id])=>!e.scopeAtomIds.includes(id)))return;
  if(e.criterion==='substituent-groups'){
    if(e.attachmentBonds?.length!==selected.length||e.attachmentBonds.some(([parent,external,locant])=>{
      const actual=graph.bonds.some(([a,b])=>a===parent&&b===external||a===external&&b===parent);
      return !actual||!e.scopeAtomIds.includes(parent)||e.scopeAtomIds.includes(external)||!selected.includes(locant)
        ||!e.numberingMap.some(([id,n])=>id===parent&&n===locant);
    }))return;
  }
  const tied=actual===0;
  const criterionName=e.criterion==='principal-function'?'principal function':e.criterion==='multiple-bonds'?'multiple bonds':'substituent groups';
  const rule=e.criterion==='principal-function'?'P-14.4(c); P-14.3.5'
    :e.criterion==='multiple-bonds'?'P-14.4(e)(ii); P-14.3.5':'P-14.4(f)–(g); P-14.3.5';
  return {id:`numbering.${e.criterion}`,kind:'numbering-orientation',family:'numbering',rule,
    evidenceSource:'recorded parent-orientation comparison',atomIds:[...new Set([...e.locantAtoms.map(([id])=>id),
      ...(e.locantBonds??[]).flatMap(([a,b])=>[a,b]),...(e.attachmentBonds??[]).flatMap(([a,b])=>[a,b])])],
    bondIds:[...(e.locantBonds??[]).map(([a,b])=>[a,b] as [number,number]),
      ...(e.attachmentBonds??[]).map(([a,b])=>[a,b] as [number,number])],
    locants:selected,numberingScope:e.scope,result:tied?'criterion-tie':'criterion-decisive',
    explanation:tied?{es:`${criterionName} recibe los mismos localizadores en ambas orientaciones; este criterio empata y no demuestra equivalencia estructural.`,en:`${criterionName} has the same locants in both directions; this criterion is tied and does not demonstrate structural equivalence.`}
      :{es:`La comparación de ${criterionName} da el conjunto de localizadores ${selected.join(', ')} frente a ${alternative.join(', ')}; decide el primer punto de diferencia.`,en:`The ${criterionName} comparison gives locant set ${selected.join(', ')} versus ${alternative.join(', ')}; the first point of difference decides.`},
    why:{es:`IUPAC ${rule}: los conjuntos de localizadores se comparan término a término en el orden de prioridad aplicable.`,
      en:`IUPAC ${rule}: locant sets are compared term by term in the applicable order of priority.`},
    nameFragments:[],dependsOn:[],verification:'verified'};
}

/** Wrap a previously verified fixed-numbering decision using its own mapped scope. */
export function fixedNumberingDecision(input: {source: PedagogicalDecision; graph: GeneratedMolecule;
  profile?: 'blue-book-2013' | 'iupac-1979-legacy'; numberingMap: readonly (readonly [number, number | string])[]}): PedagogicalDecision | undefined {
  const {source,graph,profile,numberingMap}=input;
  if(profile!=='blue-book-2013'||source.kind!=='conventional-numbering'||source.verification!=='verified'
    || !numberingMap.length || new Set(numberingMap.map(([id])=>id)).size!==numberingMap.length
    || new Set(numberingMap.map(([,n])=>String(n))).size!==numberingMap.length
    || numberingMap.some(([id])=>!graph.atoms.some(a=>a.id===id))
    || source.locants.some(n=>!numberingMap.some(([id,locant])=>String(locant)===String(n)&&source.atomIds.includes(id)))
    || source.atomIds.some(id=>!graph.atoms.some(a=>a.id===id))
    || source.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x))) return;
  return {id:'numbering.fixed.'+source.id,kind:'conventional-numbering',family:source.family,
    rule:'P-14.4(a)',evidenceSource:source.evidenceSource,atomIds:[...source.atomIds],bondIds:[...source.bondIds],
    locants:[...source.locants],numberingScope:source.numberingScope??'parent',result:source.result,
    explanation:{es:'La numeración convencional de esta estructura se conserva al asignar sus localizadores.',
      en:'The conventional numbering of this structure is retained when assigning its locants.'},
    why:{es:'IUPAC P-14.4(a): cuando la numeración de un sistema está fijada, se utiliza esa numeración.',
      en:'IUPAC P-14.4(a): when a system has fixed numbering, that numbering is used.'},
    nameFragments:[...source.nameFragments],dependsOn:[source.id],verification:'verified'};
}

/** Assign only locants explicitly present in a structural map; this never validates a displayed name. */
export function structuralLocantAssignmentDecision(input: {source: {id:string;atomIds:readonly number[];
  numbering?:readonly (readonly [number,number|string])[]}; graph:GeneratedMolecule;
  profile:'blue-book-2013'|'iupac-1979-legacy'}):PedagogicalDecision|undefined {
  const {source,graph,profile}=input, map=source.numbering??[], graphAtoms=new Set(graph.atoms.map(atom=>atom.id));
  if(profile!=='blue-book-2013'||!map.length||!source.atomIds.length
    ||new Set(source.atomIds).size!==source.atomIds.length
    ||map.some(([id])=>!source.atomIds.includes(id)||!graphAtoms.has(id))
    ||new Set(map.map(([id])=>id)).size!==map.length
    ||new Set(map.map(([,locant])=>String(locant))).size!==map.length
    ||map.some(([,locant])=>!/^([1-9]\d*|N|[1-9]\d*[a-z])$/.test(String(locant))))return;
  const ordered=[...map].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'en',{numeric:true}));
  for(let i=1;i<ordered.length;i++){
    const previous=ordered[i-1][1],current=ordered[i][1];
    if(typeof previous==='number'&&typeof current==='number'&&current===previous+1
      &&!graph.bonds.some(([a,b])=>a===ordered[i-1][0]&&b===ordered[i][0]||b===ordered[i-1][0]&&a===ordered[i][0]))return;
  }
  const locants=ordered.map(([,locant])=>locant),atoms=ordered.map(([id])=>id);
  const bonds=graph.bonds.filter(([a,b])=>atoms.includes(a)&&atoms.includes(b));
  return {id:'numbering.structural.assignment.'+source.id,kind:'attachment-locants',family:'numbering',
    rule:'P-14.3.1',evidenceSource:'explicit structural atom-to-locant map',atomIds:atoms,bondIds:bonds.map(([a,b])=>[a,b]),
    locants,numberingScope:'structural-region',result:'structural-locant-assignment',
    explanation:{es:`El mapa estructural asigna los localizadores ${locants.join(', ')} a átomos de esta región.`,
      en:`The structural map assigns locants ${locants.join(', ')} to atoms in this region.`},
    why:{es:'IUPAC P-14.3.1: los localizadores numéricos identifican posiciones; aquí se muestran solo los que están vinculados a átomos en el mapa estructural.',
      en:'IUPAC P-14.3.1: numerical locants identify positions; only locants mapped to atoms in the structural region are shown here.'},
    nameFragments:[],dependsOn:[],verification:'verified'};
}

/** Reuse an attachment decision only when its locant belongs to its scope map. */
export function mappedLocantDecision(input: {source: PedagogicalDecision; graph: GeneratedMolecule;
  numberingMap: readonly (readonly [number, number | string])[]; scopeAtomIds: readonly number[];
  profile?: 'blue-book-2013' | 'iupac-1979-legacy'}): PedagogicalDecision | undefined {
  const {source,graph,numberingMap,scopeAtomIds,profile}=input;
  const graphAtoms=new Set(graph.atoms.map(atom=>atom.id));
  const scope=new Set(scopeAtomIds);
  if(profile!=='blue-book-2013'||source.kind!=='attachment-locants'||source.verification!=='verified'
    || !source.locants.length || !scope.size || scope.size!==scopeAtomIds.length
    || [...scope].some(id=>!graphAtoms.has(id)) || !numberingMap.length
    || new Set(numberingMap.map(([id])=>id)).size!==numberingMap.length
    || new Set(numberingMap.map(([,value])=>String(value))).size!==numberingMap.length
    || numberingMap.some(([id])=>!scope.has(id)||!graphAtoms.has(id))
    || source.atomIds.some(id=>!graphAtoms.has(id))
    || source.locants.some(n=>numberingMap.filter(([id,value])=>String(value)===String(n)&&source.atomIds.includes(id)).length!==1)
    || source.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)
      || !source.atomIds.includes(a)||!source.atomIds.includes(b)))return;
  // Every claimed attachment must cross the mapped scope boundary. This keeps
  // an unrelated, valid graph edge from certifying a locant decision.
  if(!source.bondIds.some(([a,b])=>scope.has(a)!==scope.has(b)))return;
  return {...source,id:'numbering.mapped.'+source.id,rule:'P-14.3',dependsOn:[source.id],
    evidenceSource:'verified scope map and attachment bond',nameFragments:[...source.nameFragments],
    componentBindings:source.componentBindings?.map(binding=>({...binding}))};
}

/** Identify written parent locants from a reconciled map, without choosing an orientation. */
export function mappedParentLocants(input: {parent: NameComponent; graph: GeneratedMolecule; name: string;
  profile?: 'blue-book-2013' | 'iupac-1979-legacy'}): PedagogicalDecision | undefined {
  const {parent,graph,name,profile}=input, map=parent.numbering, written=parent.writtenLocants ?? [];
  const parentAtoms=new Set(parent.atomIds), graphAtoms=new Set(graph.atoms.map(atom=>atom.id));
  if(profile!=='blue-book-2013'||!written.length||!parentAtoms.size||parentAtoms.size!==parent.atomIds.length||map.length!==parent.atomIds.length
    || new Set(map.map(([id])=>id)).size!==parent.atomIds.length
    || new Set(map.map(([,n])=>String(n))).size!==map.length
    || map.some(([id])=>!parentAtoms.has(id)||!graphAtoms.has(id))
    || written.some(w=>!Number.isInteger(w.start)||!Number.isInteger(w.end)||w.start<0||w.end<=w.start
      || !parentAtoms.has(w.atomId)||!Number.isInteger(w.locant)||name.slice(w.start,w.end)!==String(w.locant)
      || !map.some(([id,n])=>id===w.atomId&&n===w.locant)))return;
  const reached=new Set<number>();
  if(parent.atomIds.length){const pending=[parent.atomIds[0]];while(pending.length){const id=pending.pop()!;if(reached.has(id))continue;reached.add(id);
    for(const [a,b] of graph.bonds)if(a===id&&parentAtoms.has(b)&&!reached.has(b))pending.push(b);else if(b===id&&parentAtoms.has(a)&&!reached.has(a))pending.push(a);}}
  if(reached.size!==parentAtoms.size)return;
  const atoms=[...new Set(written.map(w=>w.atomId).filter((id):id is number=>Number.isInteger(id)))],
    locants=[...new Set(written.map(w=>w.locant))].sort((a,b)=>a-b);
  const attachmentBonds:[number,number][]=graph.bonds.flatMap(bond=>{
    const [a,b]=bond;
    return typeof a==='number'&&typeof b==='number'&&parentAtoms.has(a)!==parentAtoms.has(b)
      &&written.some(w=>w.atomId===(parentAtoms.has(a)?a:b))?[[a,b]]:[];
  });
  return {id:'numbering.mapped.parent',kind:'attachment-locants',family:'numbering',rule:'P-14.3.1',
    evidenceSource:'reconciled parent map and written locant spans',atomIds:[...new Set([...atoms,...attachmentBonds.flat()])],
    bondIds:attachmentBonds.map(([a,b])=>[a,b]),locants,
    numberingScope:'parent',result:'mapped-parent-locants',
    explanation:{es:`Los localizadores ${locants.join(', ')} identifican posiciones de la estructura principal.`,
      en:`The locants ${locants.join(', ')} identify positions on the parent structure.`},
    why:{es:'IUPAC P-14.3.1 y P-14.3.2: los números arábigos son localizadores y se colocan antes de la parte del nombre a la que se refieren; el mapa estructural vincula cada localizador escrito con su átomo.',
      en:'IUPAC P-14.3.1 and P-14.3.2: Arabic numerals are locants and are placed before the name part they refer to; the structural map links each written locant to its atom.'},
    nameFragments:written.map(w=>name.slice(w.start,w.end)),dependsOn:[],verification:'verified'};
}
