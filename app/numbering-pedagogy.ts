import type { PedagogicalDecision } from './pedagogical-decision-model.ts';
import type { GeneratedMolecule } from './name-to-molecule.ts';

/** A comparison is local to a numbering scope; it never establishes FULL. */
export type NumberingComparisonEvidence = {
  scope: 'parent' | 'substituent' | 'ring' | 'heteroatom';
  criterion: 'principal-function';
  selectedLocants: readonly number[];
  alternativeLocants: readonly number[];
  comparison: -1 | 0 | 1;
  locantAtoms: readonly (readonly [number, number])[];
};

export function numberingDecision(input: { evidence: NumberingComparisonEvidence; graph: GeneratedMolecule;
  profile: 'blue-book-2013' | 'iupac-1979-legacy' }): PedagogicalDecision | undefined {
  const {evidence:e,graph,profile}=input;
  if (profile !== 'blue-book-2013' || e.criterion !== 'principal-function' || e.scope !== 'parent'
    || !e.selectedLocants.length || e.selectedLocants.length !== e.alternativeLocants.length
    || e.selectedLocants.some(n=>!Number.isInteger(n)||n<1) || e.alternativeLocants.some(n=>!Number.isInteger(n)||n<1)) return;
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
