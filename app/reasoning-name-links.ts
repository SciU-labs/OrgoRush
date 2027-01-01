import type { ReasoningNameFragment } from "./reasoning-name-fragments.ts";
import type { FunctionalContribution } from "./reasoning-functional-groups.ts";
import type { PedagogicalNameInventory } from "./pedagogical-name-inventory.ts";
import { translateSpanishIupacToOpsin } from "./iupac-name-normalization.ts";

/** Map a verified English inventory to its generated Spanish presentation.
 * Accept only a single exact translated interval; repeated or uncertain
 * matches are deliberately left unlinked. The caller verifies the complete
 * presentation against the same reconciled derivation first. */
export function translatedInventoryFragments(inventory:PedagogicalNameInventory, displayedName:string,
  localizedInventory?:PedagogicalNameInventory):ReasoningNameFragment[] {
  // Prefer the exact intervals supplied by a reconciled localized parse.
  // A source identity can only move to a unique component on the same graph.
  if(localizedInventory?.name===displayedName) return inventory.components.flatMap(source=>{
    if(source.evidence!=="available" || source.aspect!=="identity"
      || !["parent","suffix","prefix","substituent","unsaturation"].includes(source.role))return [];
    const matches=localizedInventory.components.filter(target=>target.evidence==="available"
      && target.aspect==="identity" && target.role===source.role
      && target.atomIds.length===source.atomIds.length && target.atomIds.every(id=>source.atomIds.includes(id))
      && target.bondIds.length===source.bondIds.length && target.bondIds.every(([a,b])=>
        source.bondIds.some(([x,y])=>a===x&&b===y||a===y&&b===x))
      && displayedName.slice(target.start,target.end)===target.text);
    const exact=matches.filter(item=>item.id===source.id);
    const target=exact.length===1?exact[0]:matches.length===1?matches[0]:undefined;
    if(!target)return [];
    const kind:ReasoningNameFragment["kind"]=source.role==="parent"?"parent":source.role==="suffix"?"function"
      :source.role==="unsaturation"?"unsaturation":"substituent";
    // A localized suffix may occupy the end of the parent spelling and
    // have an additional leading word (for example a carboxylic acid).
    const suffix=source.role==="parent" ? localizedInventory.components.find(item=>item.role==="suffix"
      && item.aspect==="identity" && item.start>target.start && item.start<target.end) : undefined;
    const text=suffix?displayedName.slice(target.start,suffix.start):target.text;
    const extras=source.role==="suffix" ? localizedInventory.components.filter(item=>item.aspect==="identity"
      && item.id.startsWith(target.id+".identity.") && displayedName.slice(item.start,item.end)===item.text) : [];
    return [{text,start:target.start,kind,label:text,semanticId:source.id,atomIds:source.atomIds,bondIds:source.bondIds},
      ...extras.map(item=>({text:item.text,start:item.start,kind,label:item.text,semanticId:source.id,
        atomIds:source.atomIds,bondIds:source.bondIds}))];
  });
  const source=inventory.components.filter(item=>item.evidence==="available" && item.aspect==="identity"
    && ["parent","suffix","prefix","substituent","unsaturation"].includes(item.role)
    && item.text && inventory.sourceName.slice(item.start,item.end)===item.text);
  const terms=new Set(source.map(item=>item.text));
  const matches=new Map<string,{text:string;start:number}[]>();
  for(let start=0;start<displayedName.length;start++) for(let end=start+1;end<=displayedName.length;end++){
    const text=displayedName.slice(start,end);
    if(!/^[\p{L}\d]/u.test(text)||!/[\p{L}\d]$/u.test(text))continue;
    if(end<displayedName.length && /\p{L}/u.test(displayedName[end]))continue;
    const translated=translateSpanishIupacToOpsin(text);
    if(terms.has(translated))matches.set(translated,[...matches.get(translated)??[],{text,start}]);
  }
  return source.flatMap(item=>{
    const found=matches.get(item.text)?.filter(match=>item.role==="suffix" || match.start===0
      || !/\p{L}/u.test(displayedName[match.start-1]));
    if(found?.length!==1)return [];
    const kind:ReasoningNameFragment["kind"]=item.role==="parent"?"parent":item.role==="suffix"?"function"
      :item.role==="unsaturation"?"unsaturation":"substituent";
    return [{...found[0],kind,label:found[0].text,semanticId:item.id,atomIds:item.atomIds,bondIds:item.bondIds}];
  });
}

export type ReasoningNameLinkPart = {
  text: string;
  stepNumber?: string;
  relatedStepNumbers?: string[];
  semanticId?: string;
  bondType?: "double" | "triple";
  locant?: number;
  bondIds?: readonly (readonly [number, number])[];
  explanation?: string;
  contributions?: FunctionalContribution[];
  atomIds?: readonly number[];
};

/** Turn 04C's literal fragments into nonoverlapping links without changing the name. */
export function buildReasoningNameLinkParts(
  name: string,
  fragments: Readonly<Record<string, ReasoningNameFragment>>,
  steps: readonly { number: string }[],
  options?: { prioritizeSpecific?: boolean },
): ReasoningNameLinkPart[] {
  const available = new Set(steps.map((step) => step.number));
  const candidates = Object.entries(fragments).flatMap(([stepNumber, evidence]) =>
    [evidence, ...(evidence.additionalFragments ?? [])].flatMap((fragment) => {
      const start = fragment.start ?? name.indexOf(fragment.text);
      const matchesAtStart = start >= 0 && name.slice(start, start + fragment.text.length) === fragment.text;
      return available.has(stepNumber) && fragment.text && matchesAtStart
        && (fragment.start !== undefined || name.lastIndexOf(fragment.text) === start)
        ? [{ stepNumber, start, end: start + fragment.text.length, text: fragment.text, kind:fragment.kind,
          contributions: fragment.contributions, atomIds: fragment.atomIds, semanticId: fragment.semanticId,
          bondType: fragment.bondType, locant: fragment.locant, bondIds: fragment.bondIds, explanation: fragment.explanation }]
        : [];
    }));
  // Explicit graph semantics take precedence over an overlapping generic prefix
  // span. Otherwise keep the existing longest-literal and step-number ordering.
  const attachments = candidates.filter(item=>item.semanticId?.startsWith("substituent:multiple-attachment:"));
  // A graph-backed descriptor owns its written interval even when it sits
  // inside the span of a complete substituent. Keep its stage and target.
  const descriptor = (item: typeof candidates[number]) => item.kind === "stereo"
    && Boolean(item.semanticId?.startsWith("stereo-descriptor:") || item.semanticId?.startsWith("stereo:"));
  const insideAttachment = (item: typeof candidates[number]) =>
    /^(?:numbering:multiple-attachment:\d+:internal:|stereo:rs:)/.test(item.semanticId ?? "")
    && attachments.some(attachment=>item.start>=attachment.start && item.end<=attachment.end);
  candidates.sort((a, b) => Number(descriptor(b)) - Number(descriptor(a))
    || Number(insideAttachment(b)) - Number(insideAttachment(a))
    || (options?.prioritizeSpecific ? Number(b.kind === "numbering" || b.kind === "function") - Number(a.kind === "numbering" || a.kind === "function") : 0)
    || Number(Boolean(b.contributions?.length || b.atomIds?.length)) - Number(Boolean(a.contributions?.length || a.atomIds?.length))
    || Number(Boolean(b.semanticId || b.bondIds?.length)) - Number(Boolean(a.semanticId || a.bondIds?.length))
    || b.text.length - a.text.length || a.stepNumber.localeCompare(b.stepNumber));
  const chosen: typeof candidates = [];
  for (const candidate of candidates) {
    let remaining = [candidate];
    for (const item of chosen) {
      remaining = remaining.flatMap((part) => {
        if (part.start >= item.end || part.end <= item.start) return [part];
        return [
          ...(part.start < item.start ? [{ ...part, end: item.start, text: name.slice(part.start, item.start) }] : []),
          ...(part.end > item.end ? [{ ...part, start: item.end, text: name.slice(item.end, part.end) }] : []),
        ];
      });
    }
    chosen.push(...remaining.filter((part) => /[a-záéíóúüñ0-9]/i.test(part.text)));
  }
  chosen.sort((a, b) => a.start - b.start);
  const parts: ReasoningNameLinkPart[] = [];
  let cursor = 0;
  for (const item of chosen) {
    if (item.start > cursor) parts.push({ text: name.slice(cursor, item.start) });
    const relatedStepNumbers = [...new Set(candidates
      .filter((candidate) => candidate.stepNumber !== item.stepNumber && candidate.start >= item.start && candidate.end <= item.end)
      .map((candidate) => candidate.stepNumber))];
    parts.push({ text: item.text, stepNumber: item.stepNumber, relatedStepNumbers,
      ...(item.atomIds ? { atomIds: item.atomIds } : {}),
      ...(item.contributions?.length ? { contributions: item.contributions } : {}),
      ...(item.semanticId ? { semanticId: item.semanticId } : {}),
      ...(item.bondType ? { bondType: item.bondType } : {}),
      ...(item.locant !== undefined ? { locant: item.locant } : {}),
      ...(item.bondIds ? { bondIds: item.bondIds } : {}),
      ...(item.explanation ? { explanation: item.explanation } : {}) });
    cursor = item.end;
  }
  if (cursor < name.length) parts.push({ text: name.slice(cursor) });
  return parts.length ? parts : [{ text: name }];
}
