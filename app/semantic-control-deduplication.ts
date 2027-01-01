import type { PriorityReasoningStep } from "./reasoning-derivation-adapter.ts";
import type { ReasoningNameFragment } from "./reasoning-name-fragments.ts";
import type { ReasoningVisualTarget } from "./reasoning-visual-targets.ts";
import { reasoningFragmentId } from "./reasoning-visual-targets.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { ValidatedNameDerivation } from "./validated-name-derivation.ts";

const sortedAtoms = (ids: readonly number[]) => [...new Set(ids)].sort((a,b)=>a-b);
const sortedBonds = (ids: readonly (readonly [number,number])[]) =>
  [...new Set(ids.map(([a,b])=>`${Math.min(a,b)}:${Math.max(a,b)}`))].sort();

/** Keep technical decision evidence intact and omit exact repeated sentences
 * from the displayed rationale. */
export function displayedRationale(explanation:string, rationale?:string) {
  return (rationale??"").split(/(?<=[.!?])\s+/).map(s=>s.trim())
    .filter(s=>s&&!(s.length>15&&explanation.includes(s))).join(" ");
}

/** A semantic ID identifies a decision within the existing presentation. Equal
 * regions alone cannot establish equivalence. Missing evidence keeps both controls. */
export function equivalentPedagogicalControls(
  a: ReasoningNameFragment, b: ReasoningNameFragment,
  x: ReasoningVisualTarget | undefined, y: ReasoningVisualTarget | undefined,
) {
  if (!a.semanticId || a.semanticId !== b.semanticId || !x || !y || !x.atomIds.length
    || !a.controlPresentation || !b.controlPresentation || a.kind !== b.kind
    || a.numberingScope !== b.numberingScope
    || a.controlPresentation.scopeId !== b.controlPresentation.scopeId
    || a.controlPresentation.category !== b.controlPresentation.category
    || a.controlPresentation.level !== b.controlPresentation.level
    || a.structuralReference !== b.structuralReference
    || a.explanation !== b.explanation) return false;
  const signature = (t:ReasoningVisualTarget) => JSON.stringify([
    sortedAtoms(t.atomIds), sortedBonds(t.bondIds),
    [...new Set(t.locants.map(([id,n])=>JSON.stringify([id,n])))].sort(),
  ]);
  return signature(x) === signature(y);
}

/** Keep original targets for navigation, including the IDs of consolidated
 * written occurrences. Only presentation changes; chemical decisions stay intact. */
export function consolidateSemanticControls(step: PriorityReasoningStep) {
  if (!step.fragments) return [];
  const parts = [step.fragments, ...step.fragments.additionalFragments ?? []];
  const kept: ReasoningNameFragment[] = [];
  const aliases: {originalId:string; canonicalId:string}[] = [];
  let removed=0;
  for (const part of parts) {
    const id=reasoningFragmentId(step.number,part);
    const match=kept.find(other=>equivalentPedagogicalControls(other,part,
      step.fragmentTargets[reasoningFragmentId(step.number,other)],step.fragmentTargets[id]));
    if (match) {
      removed++;
      const canonicalId=reasoningFragmentId(step.number,match);
      if (id!==canonicalId) aliases.push({originalId:id,canonicalId});
    } else kept.push({...part,additionalFragments:undefined});
  }
  if (removed) {
    step.fragments={...kept[0],additionalFragments:kept.slice(1)};
    step.controlAliases={...step.controlAliases,...Object.fromEntries(aliases.map(a=>[a.originalId,a.canonicalId]))};
  }
  return aliases;
}

/** Omit repeated prose only when the same decision and target have already
 * been explained. Keep the control, its selection and its navigation intact. */
export function refineRepeatedControlExplanations(steps: PriorityReasoningStep[]) {
  const explained: {part:ReasoningNameFragment; target:ReasoningVisualTarget|undefined; text:string}[]=[];
  for (const step of steps) {
    if (!step.fragments) continue;
    const parts=[step.fragments,...step.fragments.additionalFragments??[]];
    const revised=parts.map(part=>{
      const target=step.fragmentTargets[reasoningFragmentId(step.number,part)];
      if (!part.explanation) return {...part,additionalFragments:undefined};
      const repeated=part.explanation===step.explanation || explained.some(previous=>
        previous.text===part.explanation && equivalentPedagogicalControls(previous.part,part,previous.target,target));
      explained.push({part,target,text:part.explanation});
      return {...part,additionalFragments:undefined,...(repeated?{explanation:undefined}:{})};
    });
    step.fragments={...revised[0],additionalFragments:revised.slice(1)};
  }
}

/** Once a nested branch has been explained, the parent substitution step
 * summarizes its actual attachments. Keep the earlier branch decisions and
 * all controls available for exploration. */
export function summarizePreviouslyExplainedBranches(steps:PriorityReasoningStep[],derivation:ValidatedNameDerivation,
  graph:GeneratedMolecule,language:"en"|"es",names:ReadonlyMap<string,string>) {
  if (derivation.status!=="FULL") return;
  const parent=derivation.components.find(c=>c.id==="parent");
  const suffix=derivation.components.find(c=>c.role==="suffix");
  if (!parent) return;
  const en=language==="en";
  const graphBond=(a:number,b:number)=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a);
  for (const [index,step] of steps.entries()) {
    const parts=step.fragments?[step.fragments,...step.fragments.additionalFragments??[]]:[];
    const roots=derivation.components.filter(c=>c.role==="substituent"&&c.parentId===parent.id
      &&step.decisionIds?.includes("substituent-composition:"+c.id)
      &&step.componentIds.includes(c.id)&&parts.some(p=>p.semanticId===c.id));
    if (!roots.length || !roots.every(root=>derivation.components.some(child=>child.parentId===root.id
      &&steps.slice(0,index).some(previous=>previous.decisionIds?.includes("substituent-composition:"+child.id))))) continue;
    const sentences:string[]=[];
    for (const root of roots) {
      const label=en?root.text:names.get(root.id);
      const attachments=root.bondIds.flatMap(([a,b])=>{
        const inner=root.atomIds.includes(a)?a:root.atomIds.includes(b)?b:undefined;
        if (inner===undefined) return [];
        const outer=inner===a?b:a;
        const inParent=parent.atomIds.includes(outer)||Boolean(suffix?.atomIds.includes(outer));
        return inParent&&graphBond(inner,outer)?[{inner,outer}]:[];
      });
      if (!label || attachments.length!==1) break;
      const {inner,outer}=attachments[0];
      const locant=parent.numbering.find(([id])=>id===outer)?.[1];
      const atom=graph.atoms.find(a=>a.id===outer),joining=graph.atoms.find(a=>a.id===inner);
      if (root.locant==="N" && atom?.element==="N") sentences.push(en
        ? `“${label}” attaches to the parent nitrogen.` : `«${label}» se une al nitrógeno de la estructura principal.`);
      else if (typeof locant==="number" && root.locant===locant) {
        const via=joining?.element&&joining.element!=="C"?joining.element:undefined;
        const site=(atom?.element??"C")+locant;
        sentences.push(en?`“${label}” attaches at parent ${site} (position ${locant})${via?` through ${via}`:""}.`
          :`«${label}» se une a ${site} de la estructura principal (posición ${locant})${via?` mediante ${via}`:""}.`);
      } else break;
    }
    if (sentences.length===roots.length) {
      const previous=step.explanation;
      step.explanation=sentences.join(" ");
      if(previous && previous!==step.explanation)
        step.advancedExplanation=[step.advancedExplanation,previous].filter(Boolean).join(" ");
    }
  }
}
