import type {GeneratedMolecule} from "./name-to-molecule.ts";
import type {PriorityReasoningStep} from "./reasoning-derivation-adapter.ts";
import type {ReasoningNameFragment} from "./reasoning-name-fragments.ts";
import {reasoningFragmentId} from "./reasoning-visual-targets.ts";
import {heteroatomEvidence,heteroatomRoleExplanation} from "./heteroatom-pedagogy.ts";

/** Project graph evidence into the active local presentation. These references
 * describe structure and never create written-name intervals. */
export function integrateLocalCoverage(steps:PriorityReasoningStep[], graph:GeneratedMolecule,
  parentIds:readonly number[], numbering:ReadonlyMap<number,number>, name:string, language:"en"|"es",
  options:{reconciled?:boolean}={}) {
  const en=language==="en", atoms=new Map(graph.atoms.map(a=>[a.id,a]));
  const parent=new Set(parentIds);
  const owner=steps.find(s=>s.nameRole==="function")
    ??steps.find(s=>s.title===(en?"Principal functional group":"Grupo funcional principal"))
    ??steps.find(s=>s.semanticRole==="parent")??steps[0];
  if(!owner)return;
  const append=(step:PriorityReasoningStep,text:string)=>{
    if(!step.explanation.includes(text))step.explanation+=" "+text;
  };
  const allText=()=>steps.map(s=>s.explanation).join(" ");
  const control=(step:PriorityReasoningStep,key:string,label:string,ids:number[],bonds:readonly (readonly [number,number])[],
    locants:readonly (readonly [number,number|string])[]=[])=>{
    const part:ReasoningNameFragment={text:label,label,kind:"numbering",semanticId:"coverage:"+key,
      structuralReference:"local-structural-role",atomIds:ids,bondIds:bonds};
    const id=reasoningFragmentId(step.number,part);
    if(step.fragmentTargets[id])return;
    step.fragmentTargets={...step.fragmentTargets,[id]:{stepNumber:step.number,fragmentId:id,atomIds:ids,bondIds:bonds,locants}};
    step.fragments=step.fragments?{...step.fragments,additionalFragments:[...step.fragments.additionalFragments??[],part]}:part;
  };
  const connectedWithout=(start:number,excluded:number)=>{
    const ids=new Set<number>([start]),queue=[start];
    while(queue.length){const a=queue.pop()!;for(const [x,y] of graph.bonds){
      const b=x===a?y:y===a?x:undefined;
      if(b!==undefined&&b!==excluded&&!ids.has(b)){ids.add(b);queue.push(b);}
    }}
    return [...ids];
  };
  for(const role of heteroatomEvidence(graph,parentIds)){
    if(options.reconciled&&!["ester","carboxyl"].includes(role.role))continue;
    if(!["ester","carboxyl","amide","carbonyl","hydroxyl","phenolic-hydroxyl","ether","nitro"].includes(role.role))continue;
    const exocyclicAcyl=(role.role==="ester"||role.role==="carboxyl")&&graph.bonds.some(([a,b,order=1])=>
      order===1&&(a===role.center&&parent.has(b)||b===role.center&&parent.has(a)));
    if(!exocyclicAcyl&&!role.atomIds.some(id=>parent.has(id)))continue;
    const explanation=heteroatomRoleExplanation(role,language);
    if(!allText().includes(explanation))append(owner,explanation);
    if(role.role==="ester"||role.role==="carboxyl"){
      for(const id of role.atomIds.filter(id=>atoms.get(id)?.element==="O")){
        const edge=graph.bonds.find(([a,b])=>(a===id&&b===role.center||b===id&&a===role.center));
        if(!edge)continue;
        const label=(edge[2]??1)===2?(en?"Carbonyl oxygen":"Oxígeno carbonílico")
          :role.role==="ester"?(en?"Ester linking oxygen":"Oxígeno de enlace del éster")
          :(en?"Carboxyl hydroxyl oxygen":"Oxígeno del hidroxilo carboxílico");
        control(owner,role.role+":"+id,label,[id],[[edge[0],edge[1]]]);
      }
      if(role.role==="ester"){
        const link=role.atomIds.find(id=>atoms.get(id)?.element==="O"&&graph.bonds.filter(([a,b])=>a===id||b===id).length===2);
        const acyl=link===undefined?role.atomIds.filter(id=>parent.has(id)):connectedWithout(role.center,link);
        const start=link===undefined?undefined:graph.bonds.flatMap(([a,b])=>a===link?[b]:b===link?[a]:[]).find(id=>id!==role.center);
        if(start!==undefined&&link!==undefined&&!acyl.includes(start)){
          control(owner,"acyl:"+role.center,en?"Acid-derived portion":"Porción derivada del ácido",acyl,
            graph.bonds.filter(([a,b])=>acyl.includes(a)&&acyl.includes(b)).map(([a,b])=>[a,b]));
          const ids=connectedWithout(start,link);
          control(owner,"organic:"+start,en?"Oxygen-bound organic portion":"Porción orgánica unida al oxígeno",ids,
            graph.bonds.filter(([a,b])=>ids.includes(a)&&ids.includes(b)).map(([a,b])=>[a,b]));
          const existing=allText();
          if(!existing.includes(name))append(owner,en?`The acid-derived and oxygen-bound portions contribute to the displayed name “${name}”.`
            :`La porción derivada del ácido y la unida al oxígeno contribuyen al nombre mostrado «${name}».`);
        }
      }
    }
  }
  const ring=!options.reconciled&&graph.rings?.find(r=>r.atomIds.length===parent.size&&r.atomIds.every(id=>parent.has(id))
    &&r.atomIds.some(id=>atoms.get(id)?.element==="N"||atoms.get(id)?.element==="O"));
  if(ring&&ring.atomIds.every(id=>numbering.has(id))){
    const step=steps.find(s=>s.semanticRole==="numbering")??owner;
    const sites=ring.atomIds.map(id=>[id,numbering.get(id)!] as const).sort((a,b)=>a[1]-b[1]);
    const labels=sites.filter(([id])=>atoms.get(id)?.element!=="C").map(([id,n])=>(atoms.get(id)?.element??"C")+n);
    if(!labels.every(label=>step.explanation.includes(label)))
      append(step,en?`The conventional numbering places ${labels.join(" and ")} in the ring skeleton.`
        :`La numeración convencional sitúa ${labels.join(" y ")} en el esqueleto del anillo.`);
    control(step,"ring",en?"Heterocyclic system":"Sistema heterocíclico",ring.atomIds,
      graph.bonds.filter(([a,b])=>parent.has(a)&&parent.has(b)).map(([a,b])=>[a,b]),sites);
    for(const [id,n] of sites)if(atoms.get(id)?.element!=="C")
      control(step,"ring-site:"+n,`${atoms.get(id)?.element??"C"}${n}`,[id],[],[[id,n]]);
  }
  if(!options.reconciled&&!steps.some(s=>s.title===(en?"Assemble the name":"Construir el nombre"))){
    const last=steps.findLast(s=>s.semanticRole!=="stereo");
    if(last&&parentIds.length&&numbering.size){
      const nitrogen=steps.find(s=>s.title===(en?"Nitrogen substituents":"Sustituyentes sobre nitrógeno"));
      const fragmentTerms=nitrogen?.fragments?[nitrogen.fragments,...nitrogen.fragments.additionalFragments??[]]
        .map(p=>p.text):[];
      const explainedTerms=nitrogen?.explanation.match(/N-[\p{L}]+/gu)??[];
      const terms=[...new Set([...fragmentTerms,...explainedTerms])]
        .filter(t=>/^N[-,]/.test(t)&&name.includes(t)).sort((a,b)=>name.indexOf(a)-name.indexOf(b));
      if(terms.length){
        if(!(last===nitrogen && terms.every(term=>nitrogen?.explanation.includes(term))))
          append(last,en?`In “${name}”, ${terms.join(" and ")} identify the groups attached to nitrogen. Their prefixes precede the parent name.`
          :`En «${name}», ${terms.join(" y ")} identifican los grupos unidos al nitrógeno. Sus prefijos preceden al nombre principal.`
          );
      }else if(ring&&ring.atomIds.every(id=>numbering.has(id))){
        const sites=ring.atomIds.filter(id=>atoms.get(id)?.element!=="C")
          .map(id=>(atoms.get(id)?.element??"C")+numbering.get(id));
        append(last,en?`“${name}” names the ring system with ${sites.join(", ")} in its conventional numbering.`
          :`«${name}» nombra el sistema del anillo con ${sites.join(", ")} en su numeración convencional.`);
      }else{
        const pieces=steps.flatMap(s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[])
          .filter(p=>!p.structuralReference&&p.text.length>1&&name.includes(p.text)
            &&["parent","function","substituent","unsaturation","stereo"].includes(p.kind));
        const unique=[...new Map(pieces.map(p=>[p.text,p])).values()]
          .sort((a,b)=>name.indexOf(a.text)-name.indexOf(b.text));
        if(unique.length>1){
          const labels=unique.map(p=>`«${p.text}»`).join(en?", ":", ");
          append(last,en?`The displayed name “${name}” combines ${labels}. Their order follows the name shown above.`
            :`El nombre mostrado «${name}» combina ${labels} en el orden indicado.`);
        }
      }
    }
  }
}
