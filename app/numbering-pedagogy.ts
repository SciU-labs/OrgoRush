import type { PedagogicalDecision } from './pedagogical-decision-model.ts';
import type { GeneratedMolecule } from './name-to-molecule.ts';
import type { NameComponent } from './compositional-name-model.ts';

/** A comparison is local to a numbering scope; it never establishes FULL. */
export type NumberingComparisonEvidence = {
  scope: 'parent' | 'substituent' | 'ring' | 'heteroatom';
  criterion: 'principal-function';
  selectedLocants: readonly number[];
  alternativeLocants: readonly number[];
  comparison: -1 | 0 | 1;
  locantAtoms: readonly (readonly [number, number])[];
  numberingMap: readonly (readonly [number, number])[];
  scopeAtomIds: readonly number[];
};

export function numberingDecision(input: { evidence: NumberingComparisonEvidence; graph: GeneratedMolecule;
  profile: 'blue-book-2013' | 'iupac-1979-legacy' }): PedagogicalDecision | undefined {
  const {evidence:e,graph,profile}=input;
  if (profile !== 'blue-book-2013' || e.criterion !== 'principal-function' || e.scope !== 'parent'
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
  const tied=actual===0;
  return {id:'numbering.principal-function',kind:'numbering-orientation',family:'numbering',rule:'P-14.3.5; P-14.4',
    evidenceSource:'recorded parent-orientation comparison',atomIds:e.locantAtoms.map(([id])=>id),bondIds:[],
    locants:selected,numberingScope:e.scope,result:tied?'principal-function-tie':'principal-function-decisive',
    explanation:tied?{es:'La función principal recibe los mismos localizadores en ambos sentidos; este criterio no distingue las orientaciones.',en:'The principal function has the same locants in both directions; this criterion does not distinguish the directions.'}
      :{es:'La orientación elegida da el conjunto de localizadores más bajo a la función principal.',en:'The chosen direction gives the principal function the lower set of locants.'},
    why:{es:'Los conjuntos se comparan término a término; la función expresada mediante sufijo precede a las insaturaciones y los prefijos cuando corresponde.',
      en:'Locant sets are compared term by term; the suffix characteristic group precedes unsaturation and prefixes when applicable.'},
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

/** Reuse an attachment decision only when its locant belongs to its scope map. */
export function mappedLocantDecision(input: {source: PedagogicalDecision; graph: GeneratedMolecule;
  numberingMap: readonly (readonly [number, number | string])[]; scopeAtomIds: readonly number[];
  profile?: 'blue-book-2013' | 'iupac-1979-legacy'}): PedagogicalDecision | undefined {
  const {source,graph,numberingMap,scopeAtomIds,profile}=input;
  if(profile!=='blue-book-2013'||source.kind!=='attachment-locants'||source.verification!=='verified'
    || !source.locants.length || !numberingMap.length || new Set(numberingMap.map(([id])=>id)).size!==numberingMap.length
    || numberingMap.some(([id])=>!scopeAtomIds.includes(id)||!graph.atoms.some(atom=>atom.id===id))
    || source.locants.some(n=>!numberingMap.some(([id,value])=>String(value)===String(n)&&source.atomIds.includes(id)))
    || source.bondIds.some(([a,b])=>!graph.bonds.some(([x,y])=>a===x&&b===y||a===y&&b===x)))return;
  return {...source,id:'numbering.mapped.'+source.id,rule:'P-14.3',dependsOn:[source.id],
    evidenceSource:'verified scope map and attachment bond',nameFragments:[...source.nameFragments]};
}

/** Identify written parent locants from a reconciled map, without choosing an orientation. */
export function mappedParentLocants(input: {parent: NameComponent; graph: GeneratedMolecule; name: string;
  profile?: 'blue-book-2013' | 'iupac-1979-legacy'}): PedagogicalDecision | undefined {
  const {parent,graph,name,profile}=input, map=parent.numbering, written=parent.writtenLocants ?? [];
  if(profile!=='blue-book-2013'||!written.length||map.length!==parent.atomIds.length
    || new Set(map.map(([id])=>id)).size!==parent.atomIds.length
    || new Set(map.map(([,n])=>String(n))).size!==map.length
    || map.some(([id])=>!parent.atomIds.includes(id)||!graph.atoms.some(a=>a.id===id))
    || written.some(w=>name.slice(w.start,w.end)!==String(w.locant)
      || !map.some(([id,n])=>id===w.atomId&&n===w.locant)))return;
  const atoms=[...new Set(written.map(w=>w.atomId))], locants=[...new Set(written.map(w=>w.locant))];
  return {id:'numbering.mapped.parent',kind:'attachment-locants',family:'numbering',rule:'P-14.3.1',
    evidenceSource:'reconciled parent map and written locant spans',atomIds:atoms,bondIds:[],locants,
    numberingScope:'parent',result:'mapped-parent-locants',
    explanation:{es:`Los localizadores ${locants.join(', ')} identifican posiciones de la estructura principal.`,
      en:`The locants ${locants.join(', ')} identify positions on the parent structure.`},
    nameFragments:written.map(w=>name.slice(w.start,w.end)),dependsOn:[],verification:'verified'};
}
