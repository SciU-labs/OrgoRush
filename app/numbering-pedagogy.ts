import type { PedagogicalDecision } from './pedagogical-decision-model.ts';
import { getMainChainStereoDescriptors, inspectDoubleBondUnit, type StereoDescriptor } from './double-bond-stereochemistry.ts';
import type { GeneratedMolecule } from './name-to-molecule.ts';
import type { NameComponent } from './compositional-name-model.ts';
import { compareLocantSequences } from './compositional-name-model.ts';
import type { MainChainTetrahedralDescriptor, TetrahedralStereoCenter } from './tetrahedral-stereochemistry.ts';

/** A comparison is local to a numbering scope; it never establishes FULL. */
export type NumberingComparisonEvidence = {
  scope: 'parent' | 'substituent' | 'ring' | 'heteroatom';
  criterion: 'principal-function' | 'multiple-bonds' | 'substituent-groups' | 'prefix-citation';
  citedPrefix?: { en: string; es: string };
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

const criterionLabels: Record<NumberingComparisonEvidence['criterion'], {es:string;en:string;esPhrase:string;enPhrase:string}> = {
  'principal-function': {es:'función principal',en:'principal function',esPhrase:'la función principal',enPhrase:'the principal function'},
  'multiple-bonds': {es:'enlaces múltiples',en:'multiple bonds',esPhrase:'los enlaces múltiples',enPhrase:'multiple bonds'},
  'substituent-groups': {es:'grupos sustituyentes',en:'substituent groups',esPhrase:'los grupos sustituyentes',enPhrase:'substituent groups'},
  'prefix-citation': {es:'orden de cita',en:'citation order',esPhrase:'los prefijos en orden de cita',enPhrase:'prefixes in citation order'},
};

export function prefixCitationExplanation(prefix:{es:string;en:string},selected:readonly number[],alternative:readonly number[]) {
  return {es:`El orden de cita resuelve el empate. «${prefix.es}» es el primer prefijo cuyos localizadores difieren: ${selected.join(', ')} frente a ${alternative.join(', ')}.`,
    en:`Citation order breaks the tie. “${prefix.en}” is the first prefix whose locants differ: ${selected.join(', ')} versus ${alternative.join(', ')}.`};
}

function criterionLabel(id:string,language:'es'|'en') {
  const criterion=id.replace(/^numbering\./,'') as NumberingComparisonEvidence['criterion'];
  return criterionLabels[criterion]?.[language];
}

/** Concise presentation of the evaluated criteria, with the first difference decisive. */
export function numberingDecisionSummary(evaluated:readonly {decision:PedagogicalDecision;alternativeLocants:readonly number[]}[],language:'es'|'en',
  existingExplanation=''):string {
  const ties=evaluated.filter(item=>item.decision.result==='criterion-tie')
    .map(item=>criterionLabel(item.decision.id,language)).filter((label):label is string=>Boolean(label));
  const decisiveEntry=[...evaluated].reverse().find(item=>item.decision.result==='criterion-decisive');
  const decisive=decisiveEntry?.decision;
  const decisiveLabel=decisive&&criterionLabel(decisive.id,language);
  if(!ties.length&&!decisiveLabel)return '';
  const tieNames=evaluated.filter(item=>item.decision.result==='criterion-tie')
    .map(item=>criterionLabel(item.decision.id,language==='es'?'es':'en'))
    .filter((label):label is string=>Boolean(label));
  const tieText=tieNames.length
    ? language==='es'?`El criterio de ${tieNames.map(label=>label==='función principal'?'la función principal':`los ${label}`).join(' y ')} empata.`:`The ${tieNames.join(' and ')} criterion ties.`
    : '';
  if(decisive?.id==='numbering.prefix-citation')return existingExplanation.includes(decisive.explanation[language])
    ? "" : [tieText,decisive.explanation[language]].filter(Boolean).join(' ');
  if(!decisive||!decisiveLabel) return [tieText,language==='es'
    ?'Este empate de criterio no demuestra equivalencia estructural.'
    :'A criterion tie alone does not demonstrate structural equivalence.'].filter(Boolean).join(' ');
  const selected=decisive.locants.join(', ');
  const alternative=decisiveEntry?.alternativeLocants;
  const setsAlreadyShown=decisive.locants.every(locant=>existingExplanation.includes(String(locant)))
    &&Boolean(alternative?.every(locant=>existingExplanation.includes(String(locant))));
  const comparison=language==='es'
    ? `La comparación de los localizadores de ${criterionLabels[decisive.id.replace(/^numbering\./,'') as NumberingComparisonEvidence['criterion']].esPhrase} determina la orientación${setsAlreadyShown?'':` (${selected} frente a ${alternative?.join(', ')??''})`}.`
    : `Comparison of locants for ${criterionLabels[decisive.id.replace(/^numbering\./,'') as NumberingComparisonEvidence['criterion']].enPhrase} determines the orientation${setsAlreadyShown?'':` (${selected} versus ${alternative?.join(', ')??''})`}.`;
  return [tieText,comparison].filter(Boolean).join(' ');
}

/** Attach each applicable reference and complementary rule explanation once. */
export function numberingDecisionRationale(existing:string|undefined,decisions:readonly PedagogicalDecision[],language:'es'|'en'):string {
  const base=existing?.trim()??'';
  const referencePattern='P-\\d+(?:\\.\\d+)*(?:\\([a-z0-9]+\\))*(?:[–-]\\([a-z0-9]+\\))?';
  const listPattern=`${referencePattern}(?:\\s*(?:;|,|and|y)\\s*${referencePattern})*`;
  const citationPattern=new RegExp(`\\bIUPAC\\s+(${listPattern})\\s*[:.]?\\s*`,'gi');
  const priorReferences=[...base.matchAll(citationPattern)].flatMap(match=>match[1].match(new RegExp(referencePattern,'gi'))??[]);
  const body=base.replace(citationPattern,'').trim();
  const references=[...new Set([...priorReferences,...decisions.flatMap(decision=>decision.rule.split(/\s*;\s*/).filter(Boolean))])];
  const normalizedReferences=references.filter(reference=>{
    const root=reference.match(/^P-\d+(?:\.\d+)*/i)?.[0];
    return reference!==root||!references.some(other=>other!==reference&&other.startsWith(`${root}(`));
  });
  const explanations=[...new Set(decisions.map(decision=>decision.why?.[language]?.trim()).filter((text):text is string=>Boolean(text))) ]
    .filter(text=>!body.includes(text));
  const addition=[normalizedReferences.length?`IUPAC ${normalizedReferences.join('; ')}.`:'',...explanations].filter(Boolean).join(' ');
  return [body,addition].filter(Boolean).join(' ');
}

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
  const difference=selected.findIndex((n,i)=>n!==alternative[i]);
  const actual=difference<0?0:Math.sign(selected[difference]! - alternative[difference]!);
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
  if(e.criterion==='prefix-citation'&&(!e.citedPrefix?.es||!e.citedPrefix.en))return;
  if(e.criterion==='substituent-groups'||e.criterion==='prefix-citation'){
    if(e.attachmentBonds?.length!==selected.length
      ||new Set(e.attachmentBonds.map(([a,b])=>`${a}:${b}`)).size!==selected.length
      ||e.attachmentBonds.map(([, ,n])=>n).sort((a,b)=>a-b).some((n,i)=>n!==selected[i])
      ||selected.map(n=>ordered.length+1-n).sort((a,b)=>a-b).some((n,i)=>n!==alternative[i])
      ||e.attachmentBonds.some(([parent,external,locant])=>{
      const actual=graph.bonds.some(([a,b])=>a===parent&&b===external||a===external&&b===parent);
      return !actual||!e.scopeAtomIds.includes(parent)||e.scopeAtomIds.includes(external)||!selected.includes(locant)
        ||!e.numberingMap.some(([id,n])=>id===parent&&n===locant);
    }))return;
  }
  const tied=actual===0;
  const criterionName=criterionLabels[e.criterion];
  const rule=e.criterion==='principal-function'?'P-14.4(c); P-14.3.5'
    :e.criterion==='multiple-bonds'?'P-14.4(e)(ii); P-14.3.5'
    :e.criterion==='prefix-citation'?'P-14.4(g); P-14.3.5':'P-14.4(f); P-14.3.5';
  return {id:`numbering.${e.criterion}`,kind:'numbering-orientation',family:'numbering',rule,
    evidenceSource:'recorded parent-orientation comparison',atomIds:[...new Set([...e.locantAtoms.map(([id])=>id),
      ...(e.locantBonds??[]).flatMap(([a,b])=>[a,b]),...(e.attachmentBonds??[]).flatMap(([a,b])=>[a,b])])],
    bondIds:[...(e.locantBonds??[]).map(([a,b])=>[a,b] as [number,number]),
      ...(e.attachmentBonds??[]).map(([a,b])=>[a,b] as [number,number])],
    locants:selected,numberingScope:e.scope,numberingPresentation:tied?"criterion-evidence":"consequential",result:tied?'criterion-tie':'criterion-decisive',
    explanation:e.citedPrefix&&e.criterion==='prefix-citation'&&!tied
      ? prefixCitationExplanation(e.citedPrefix,selected,alternative)
      :tied?{es:`Los localizadores de ${criterionName.esPhrase} coinciden en ambas orientaciones; este criterio queda empatado.`,
      en:`The locants for ${criterionName.enPhrase} are the same in both orientations; this criterion is tied.`}
      :{es:`La comparación de los localizadores de ${criterionName.esPhrase} da ${selected.join(', ')} frente a ${alternative.join(', ')}. En la posición ${difference+1}, ${selected[difference]} es menor que ${alternative[difference]}.`,
        en:`Comparison of locants for ${criterionName.enPhrase} gives ${selected.join(', ')} versus ${alternative.join(', ')}. At position ${difference+1}, ${selected[difference]} is lower than ${alternative[difference]}.`},
    why:{es:e.criterion==='principal-function'
        ?'Se compara primero el conjunto de localizadores de la función principal.'
        :e.criterion==='multiple-bonds'
          ?'Si los criterios anteriores empatan, se comparan los localizadores de los enlaces múltiples antes que los de los sustituyentes.'
          :e.criterion==='prefix-citation'
            ?'Si el conjunto total empata, se da el menor localizador al primer prefijo en orden de cita cuyos localizadores difieren.'
            :'Tras los criterios de prioridad superior, se comparan los localizadores de los grupos sustituyentes.' ,
      en:e.criterion==='principal-function'
        ?'The principal-function locant set is compared first.'
        :e.criterion==='multiple-bonds'
          ?'When preceding criteria tie, multiple-bond locants are compared before substituent locants.'
          :e.criterion==='prefix-citation'
            ?'If the complete set ties, the first cited prefix with differing locants receives the lower locant.'
            :'After higher-priority criteria tie, the substituent-group locants are compared.'},
    nameFragments:[],dependsOn:[],verification:'verified'};
}

export type TetrahedralNumberingEvidence = {
  selected: MainChainTetrahedralDescriptor[];
  alternative: MainChainTetrahedralDescriptor[];
};

/** Compare R/S only on numbering variants of a single parent. The caller
 * must have exhausted the earlier applicable criteria. */
export function compareTetrahedralNumbering(path:readonly number[], reverse:readonly number[],
  centers:readonly TetrahedralStereoCenter[]) {
  if(centers.length<2 || !centers.some(c=>c.configuration==="R") || !centers.some(c=>c.configuration==="S")
    || centers.some(c=>!path.includes(c.atomId)) || path.length!==reverse.length
    || path.some((id,i)=>id!==reverse[path.length-1-i]))return;
  const position=(order:readonly number[])=>centers.map(center=>({...center,locant:order.indexOf(center.atomId)+1}))
    .sort((a,b)=>a.locant-b.locant);
  const selected=position(path),alternative=position(reverse);
  if(selected.some((center,i)=>center.locant!==alternative[i]!.locant))return;
  const comparison=compareLocantSequences(selected.filter(c=>c.configuration==="R").map(c=>c.locant),
    alternative.filter(c=>c.configuration==="R").map(c=>c.locant));
  if(comparison)return {comparison,evidence:comparison<0?{selected,alternative}:{selected:alternative,alternative:selected}};
}

export function tetrahedralNumberingDecision(evidence:TetrahedralNumberingEvidence):PedagogicalDecision {
  const written=(centers:TetrahedralNumberingEvidence["selected"])=>centers.map(c=>`${c.locant}${c.configuration}`);
  const chosen=written(evidence.selected),opposite=written(evidence.alternative);
  const first=evidence.selected.findIndex((center,i)=>center.configuration!==evidence.alternative[i]?.configuration);
  const position=evidence.selected[first]!.locant;
  return {id:"numbering.tetrahedral-orientation",kind:"numbering-orientation",family:"numbering",
    rule:"P-14.4(j)",numberingScope:"parent",evidenceSource:"tied parent orientations and configured graph centers",
    atomIds:evidence.selected.map(c=>c.atomId),bondIds:[],locants:evidence.selected.map(c=>c.locant),
    result:"criterion-decisive",nameFragments:chosen,dependsOn:[],verification:"verified",
    explanation:{es:`Resuelve la configuración: (${chosen.join(",")}) frente a (${opposite.join(",")}). En la primera diferencia, C${position} recibe R en la orientación elegida.`,
      en:`Configuration breaks the tie: (${chosen.join(",")}) versus (${opposite.join(",")}). At the first difference, the selected orientation gives R to C${position}.`},
    why:{es:"Una vez empatados los criterios anteriores, se asigna el localizador menor a R frente a S. Al invertir la cadena cambian los localizadores de los centros, cuya configuración absoluta se conserva.",
      en:"Once the preceding criteria tie, the lower locant is assigned to R before S. Reversing the chain changes the center locants while preserving each center’s absolute configuration."},
  };
}

export type GeometricNumberingEvidence = { selected: StereoDescriptor[]; alternative: StereoDescriptor[] };

export function compareGeometricNumbering(graph: GeneratedMolecule, path: number[], reverse: number[]) {
  if (path.length !== reverse.length || path.some((id,i)=>id!==reverse[path.length-1-i])) return;
  const selected = getMainChainStereoDescriptors(graph,path,true), alternative = getMainChainStereoDescriptors(graph,reverse,true);
  if (selected.length < 2 || selected.length !== alternative.length
    || selected.length !== graph.bonds.filter(bond=>bond[3]).length
    || selected.some((item,i)=>item.locant!==alternative[i]?.locant)) return;
  const pathBonds = path.slice(1).flatMap((b,i) => {
    const a = path[i]!;
    return graph.bonds.some(([x,y,order])=>order===2 && (x===a&&y===b || y===a&&x===b))
      ? [inspectDoubleBondUnit(graph,a,b,false)] : [];
  });
  if (pathBonds.some(unit=>unit?.state!=="specified" && unit?.state!=="nonstereogenic")) return;
  const first = selected.findIndex((item,i)=>item.configuration!==alternative[i]?.configuration);
  if (first < 0) return;
  const comparison = selected[first]!.configuration === "Z" ? -1 : 1;
  return {comparison,evidence:comparison < 0 ? {selected,alternative} : {selected:alternative,alternative:selected}};
}

export function geometricNumberingDecision(evidence: GeometricNumberingEvidence): PedagogicalDecision {
  const tokens = (items: StereoDescriptor[]) => items.map(item=>`${item.locant}${item.configuration}`);
  const selected = tokens(evidence.selected), alternative = tokens(evidence.alternative);
  const first = selected.findIndex((token,i)=>token!==alternative[i]);
  const locant = evidence.selected[first]!.locant;
  return {id:"numbering.double-bond-orientation",kind:"numbering-orientation",family:"numbering",
    rule:"P-14.4(j); P-93.4.2.1.2",numberingScope:"parent",
    evidenceSource:"Tied parent orientations and explicitly configured double bonds",
    atomIds:evidence.selected.flatMap(d=>d.atomIds),bondIds:evidence.selected.map(d=>d.atomIds),
    locants:evidence.selected.map(d=>d.locant),result:"criterion-decisive",nameFragments:selected,
    dependsOn:[],verification:"verified",
    explanation:{es:`Resuelve la configuración de los dobles enlaces: (${selected.join(",")}) frente a (${alternative.join(",")}). En la primera diferencia, el localizador ${locant} recibe Z.`,
      en:`Double-bond configuration breaks the tie: (${selected.join(",")}) versus (${alternative.join(",")}). At the first difference, locant ${locant} receives Z.`},
    why:{es:"Una vez empatados los criterios anteriores, Z recibe el menor localizador frente a E. Cada configuración permanece asociada con su enlace.",
      en:"Once the preceding criteria tie, Z takes the lower locant before E. Each configuration stays attached to the same bond."}};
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
