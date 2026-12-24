import type { AppLanguage } from "./i18n.ts";
import type { GeneratedMolecule } from "./name-to-molecule.ts";
import type { NameComponent, ValidatedNameDerivation } from "./validated-name-derivation.ts";
import type { PriorityReasoningStep } from "./reasoning-derivation-adapter.ts";
import type { ReasoningNameFragment } from "./reasoning-name-fragments.ts";
import { reasoningFragmentId } from "./reasoning-visual-targets.ts";
import { heteroatomEvidence, heteroatomRoleExplanation } from "./heteroatom-pedagogy.ts";

type PresentationInput = {
  steps: PriorityReasoningStep[]; derivation: ValidatedNameDerivation;
  graph: GeneratedMolecule; language: AppLanguage; names: ReadonlyMap<string,string>;
};

/** Presentation of already reconciled scopes. Never changes chemical decisions. */
export function refineAcceptancePresentation({steps,derivation,graph,language,names}:PresentationInput) {
  if (derivation.status !== "FULL") return;
  const en=language==="en";
  const atoms=new Map(graph.atoms.map(a=>[a.id,a]));
  const components=derivation.components;
  const name=(c:NameComponent)=>en?c.text:names.get(c.id);
  const parts=(s:PriorityReasoningStep)=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[];
  const save=(s:PriorityReasoningStep, list:ReasoningNameFragment[])=>{
    s.fragments=list.length?{...list[0],additionalFragments:list.slice(1)}:undefined;
  };
  const parent=components.find(c=>c.id==="parent");
  const suffix=components.find(c=>c.role==="suffix");
  const numbering=steps.find(s=>s.semanticRole==="numbering");
  const roles=heteroatomEvidence(graph,parent?.atomIds);
  // Connect a verified functional component to its chemical role. Keep its
  // existing name controls and their independently mapped targets.
  if(suffix){
    const role=roles.find(r=>["carboxyl","ester","amide","carbonyl","hydroxyl","phenolic-hydroxyl"].includes(r.role)
      &&r.atomIds.every(id=>suffix.atomIds.includes(id)));
    const owner=steps.find(s=>s.componentIds.includes(suffix.id)&&s.semanticRole!=="numbering");
    if(role&&owner){
      const explanation=heteroatomRoleExplanation(role,language);
      if(!owner.explanation.includes(explanation)) owner.explanation=[owner.explanation,explanation].filter(Boolean).join(" ");
    }
  }
  if(parent&&numbering){
    // Letter locants refer to a functional atom. Numeric ring locants retain
    // the element of the numbered atom, including N and O.
    const roots=components.filter(c=>c.role==="substituent"&&c.parentId===parent.id
      &&typeof c.locant==="string"&&/^[NO]$/.test(c.locant)&&c.text.startsWith(c.locant+"-"));
    const mapped=roots.flatMap(root=>{
      const symbol=root.locant as "N"|"O";
      const sites=graph.atoms.filter(a=>a.element===symbol
        &&(parent.atomIds.includes(a.id)||suffix?.atomIds.includes(a.id))
        &&graph.bonds.some(([x,y,o=1])=>o===1&&(x===a.id&&root.atomIds.includes(y)||y===a.id&&root.atomIds.includes(x))));
      return sites.length===1?[{root,site:sites[0]!,symbol}]:[];
    });
    if(mapped.length===roots.length&&mapped.length&&new Set(mapped.map(m=>m.site.id)).size===1){
      const {site,symbol}=mapped[0]!;
      const labels=mapped.map(({root})=>name(root)).filter((n):n is string=>Boolean(n));
      if(labels.length===mapped.length){
        const kind=suffix?.atomIds.includes(site.id)&&derivation.principalGroup==="amide"
          ? (en?"amide nitrogen":"nitrógeno amídico")
          : symbol==="N"?(en?"amine nitrogen":"nitrógeno de la amina"):(en?"functional oxygen":"oxígeno funcional");
        const list=new Intl.ListFormat(language).format(labels.map(t=>en?"“"+t+"”":"«"+t+"»"));
        const explanation=en
          ? `The locant ${symbol} identifies the ${kind}. ${list} denote groups bonded directly to that atom.`
          : `El localizador ${symbol} identifica el ${kind}. ${list} indican grupos unidos directamente a ese átomo.`;
        // Preserve other numbering decisions, replacing only the former
        // generic letter-locant sentence where it occurs.
        numbering.explanation=numbering.explanation.replace(/(?:The (?:N|O) locants? [^.]+\.|Los localizadores (?:N|O) [^.]+\.|El localizador (?:N|O) [^.]+\.)\s*/g,"").trim();
        if(!numbering.explanation.includes(explanation)) numbering.explanation=[numbering.explanation,explanation].filter(Boolean).join(" ");
        const listParts=parts(numbering).map(p=>({...p,additionalFragments:undefined}));
        for(const part of listParts){
          if(part.kind==="numbering"&&part.text===symbol&&part.atomIds?.includes(site.id)){
            part.controlPresentation={category:"written-locant",level:"primary",scopeId:"functional-"+symbol,
              scopeLabel:kind,positionLabel:symbol};
            delete part.explanation;
          }
          const root=mapped.find(m=>m.root.id===part.semanticId);
          if(root)part.controlPresentation={category:"complete-substituent",level:"primary",
            scopeId:"parent-substituents",scopeLabel:en?"Parent substituents":"Sustituyentes de la estructura principal",
            positionLabel:name(root.root)??root.root.text};
        }
        save(numbering,listParts);
      }
    }
  }
  const scopeLabel=(c:NameComponent)=>{
    const ids=new Set(c.atomIds);
    const ring=(graph.rings??[]).some(r=>r.kind==="aromatic"&&r.atomIds.every(id=>ids.has(id)));
    return ring?(en?"Aromatic ring":"Anillo aromático"):c.id==="parent"
      ?(en?"Parent chain":"Cadena principal"):(en?"Substituent":"Sustituyente");
  };
  const nRoots=components.filter(c=>c.parentId===parent?.id&&c.locant==="N");
  const principalN=suffix?.atomIds.find(id=>atoms.get(id)?.element==="N");
  if(numbering&&parent&&nRoots.length&&principalN!==undefined
    &&(derivation.principalGroup==="amide"||derivation.principalGroup==="amine")){
    const root=nRoots.find(c=>c.bondIds.some(([a,b])=>(a===principalN&&c.atomIds.includes(b)||b===principalN&&c.atomIds.includes(a))
      &&graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)));
    if(root){
      const list:ReasoningNameFragment[]=parts(numbering).map(p=>({...p,additionalFragments:undefined}));
      const existing=list.find(p=>p.kind==="numbering"&&p.text==="N"&&p.atomIds?.includes(principalN));
      const n:ReasoningNameFragment=existing??{text:"N",kind:"numbering" as const,language,
        semanticId:"amide-n-locant:"+root.id,atomIds:[principalN],
        label:derivation.principalGroup==="amide"?(en?"Amide nitrogen":"Nitrógeno amídico"):(en?"Amine nitrogen":"Nitrógeno de la amina")};
      n.controlPresentation={category:"written-locant",level:"primary",scopeId:"functional-nitrogen",
        scopeLabel:derivation.principalGroup==="amide"?(en?"Amide nitrogen":"Nitrógeno amídico"):(en?"Amine nitrogen":"Nitrógeno de la amina"),positionLabel:"N"};
      if(!existing){
        list.unshift(n);
        const id=reasoningFragmentId(numbering.number,n);
        numbering.fragmentTargets[id]={stepNumber:numbering.number,fragmentId:id,atomIds:[principalN],bondIds:[],locants:[]};
      }
      for(const p of list){
        if(p.semanticId===root.id){
          p.controlPresentation={category:"numbering-reference",level:"secondary",scopeId:root.id,
            scopeLabel:scopeLabel(root),positionLabel:name(root)??root.text};
          delete p.explanation;
        }
        const scope=p.numberingScope&&components.find(c=>c.id===p.numberingScope);
        if(!scope||p.kind!=="numbering"||p===n)continue;
        const id=p.atomIds?.[0], mapped=scope.numbering.find(([a,v])=>a===id&&String(v)===p.text);
        if(!mapped||typeof mapped[1]!=="number")continue;
        const written=components.some(c=>c.parentId===scope.id&&c.locant===mapped[1]);
        p.controlPresentation={category:written?"written-locant":"numbering-reference",
          level:written?"primary":"complementary",scopeId:scope.id,scopeLabel:scopeLabel(scope),
          positionLabel:(atoms.get(id!)?.element??"C")+p.text};
        if(written){
          const child=components.find(c=>c.parentId===scope.id&&c.locant===mapped[1]);
          const term=child&&name(child);
          if(term)p.controlPresentation.positionLabel+=" · "+term;
        }
      }
      const rootName=name(root)?.replace(/^N-/,"");
      const inner=components.filter(c=>c.parentId===root.id&&typeof c.locant==="number"
        &&root.numbering.some(([,n])=>n===c.locant)).flatMap(c=>{
          const label=name(c);return label?[label+(en?" at C":" en C")+c.locant]:[];
        });
      const functionName=derivation.principalGroup==="amide"?(en?"amide":"amida"):(en?"amine":"amina");
      if(inner.length) numbering.explanation=en
        ?"N identifies the "+functionName+" nitrogen"+(rootName?" bearing "+rootName:"")+". The parent chain and the substituent have separate numbering systems."
          +(inner.length?" Within the substituent: "+new Intl.ListFormat("en").format(inner)+".":"")
        :(derivation.principalGroup==="amide"?"El localizador N identifica el nitrógeno amídico":"El localizador N identifica el nitrógeno de la amina")+(rootName?", unido a «"+rootName+"»":"")+". La cadena principal y el sustituyente se numeran por separado."
          +(inner.length?" Dentro del sustituyente: "+new Intl.ListFormat("es").format(inner)+".":"");
      save(numbering,list);
    }
  }
  // A parent-level substituent and its internal parts serve different
  // purposes. Group only controls whose component hierarchy and targets agree.
  for(const step of steps.filter(s=>s.semanticRole==="substituent-composition")){
    const list:ReasoningNameFragment[]=parts(step).map(p=>({...p,additionalFragments:undefined}));
    const roots=components.filter(c=>c.role==="substituent"&&c.parentId===parent?.id);
    const complete=list.filter(p=>roots.some(c=>c.id===p.semanticId));
    if(!complete.length)continue;
    let foundInternal=false;
    for(const p of list){
      const component=components.find(c=>c.id===p.semanticId);
      let owner=roots.find(c=>p.numberingScope===c.id||component?.parentId===c.id);
      if(!owner&&/^(?:graph:|structural-)/.test(p.semanticId??"")){
        const target=step.fragmentTargets[reasoningFragmentId(step.number,p)];
        const matches=target?roots.filter(root=>{
          const members=new Set(root.atomIds);
          const boundary=root.bondIds.filter(([a,b])=>members.has(a)!==members.has(b));
          const allowed=new Set([...members,...boundary.flat()]);
          return target.atomIds.some(id=>members.has(id))&&target.atomIds.every(id=>allowed.has(id))
            &&target.bondIds.every(([a,b])=>graph.bonds.some(([x,y])=>x===a&&y===b||x===b&&y===a)
              &&allowed.has(a)&&allowed.has(b));
        }):[];
        if(matches.length===1)owner=matches[0];
      }
      if(!owner)continue;
      const boundary=owner.bondIds.filter(([a,b])=>owner!.atomIds.includes(a)!==owner!.atomIds.includes(b));
      const allowed=new Set([...owner.atomIds,...boundary.flat()]);
      const target=step.fragmentTargets[reasoningFragmentId(step.number,p)];
      if(!target?.atomIds.length||!target.atomIds.every(id=>allowed.has(id)))continue;
      if(p.controlPresentation)continue;
      p.controlPresentation={category:"internal-component",level:"secondary",scopeId:owner.id,
        scopeLabel:scopeLabel(owner),positionLabel:p.displayText??p.text};
      foundInternal=true;
    }
    if(!foundInternal)continue;
    for(const p of complete){
      p.controlPresentation={category:"complete-substituent",level:"primary",scopeId:"parent-substituents",
        scopeLabel:en?"Parent substituents":"Sustituyentes de la estructura principal",positionLabel:p.text};
    }
    save(step,list);
  }
  // The fused-system explanation belongs to its single ring-system decision.
  // Keep the separate, accessible controls and their exact graph targets.
  for(const step of steps){
    const list=parts(step).map(p=>({...p,additionalFragments:undefined}));
    const parentControl=list.find(p=>p.semanticId===parent?.id);
    const ringControls=list.filter(p=>/^fused-ring:\d+$/.test(p.semanticId??""));
    if(!parentControl||!parent||ringControls.length<2
      ||!list.some(p=>p.semanticId==="fusion-atoms"||p.semanticId==="fusion-bonds"))continue;
    const shared=list.filter(p=>p.semanticId===parent.id||/^fused-ring:\d+$/.test(p.semanticId??"")
      ||p.semanticId==="fusion-atoms"||p.semanticId==="fusion-bonds");
    if(!shared.every(p=>p.atomIds?.every(id=>parent.atomIds.includes(id))))continue;
    const sharedExplanation=parentControl.explanation;
    for(const p of shared){
      const primary=p===parentControl;
      if(p.explanation===sharedExplanation||p.explanation===step.explanation)delete p.explanation;
      p.controlPresentation={category:primary?"written-locant":"structural-numbering",
        level:primary?"primary":"secondary",scopeId:"fused-system",scopeLabel:en?"Fused system":"Sistema fusionado",
        positionLabel:primary?(name(parent)??(en?"Fused system":"Sistema fusionado")):p.text};
    }
    save(step,list);
  }
  // Order only controls explicitly classified as numbering positions within
  // the same scope. Preserve all other sequences and heteroatom locants.
  if(numbering?.fragments){
    const list=parts(numbering).map(p=>({...p,additionalFragments:undefined}));
    const scopes=new Set(list.flatMap(p=>p.controlPresentation&&p.kind==="numbering"?[p.controlPresentation.scopeId]:[]));
    for(const scope of scopes){
      const indices=list.flatMap((p,i)=>p.kind==="numbering"&&p.controlPresentation?.scopeId===scope
        &&/^\d+$/.test(p.text)?[i]:[]);
      const sorted=indices.map(i=>list[i]).sort((a,b)=>Number(a.text)-Number(b.text));
      indices.forEach((index,i)=>{list[index]=sorted[i];});
    }
    save(numbering,list);
  }
}
