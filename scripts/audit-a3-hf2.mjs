import {translateSpanishIupacForDisplay} from "../app/iupac-name-normalization.ts";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {primary,general,reserve,regression} from "../tests/fixtures/a3-hf2-cases.mjs";
const baseline=process.env.A3_BASELINE==="1";
const root=pathToFileURL(resolve(baseline?(process.env.A3_BASELINE_ROOT??".tmp/a3-baseline"):".","app")).href+"/";
const {reconcileSystematicName,presentValidatedSystematicName}=await import(root+"validated-name-derivation.ts");
const {buildValidatedPriorityReasoning,buildStructuralPriorityReasoning}=await import(root+"reasoning-derivation-adapter.ts");
const {deriveStructuralComponents}=await import(root+"structural-derivation.ts");
const engine=await import("../.tmp/a3-audit-page.mjs");
function metrics(steps,parts){
 const texts=steps.map(s=>s.explanation).concat(parts.map(p=>p.explanation).filter(Boolean));
 return {steps:steps.length,primary:parts.filter(p=>p.controlPresentation?.level!=="secondary").length,
  secondary:parts.filter(p=>p.controlPresentation?.level==="secondary").length,
  unclassified:parts.filter(p=>!p.controlPresentation).length,repeated:texts.filter((t,i)=>texts.indexOf(t)!==i).length,
  duplicateSemanticIds:parts.filter((p,i)=>p.semanticId&&parts.slice(0,i).some(q=>q.semanticId===p.semanticId)).length,
  namedControls:parts.filter(p=>p.start!==undefined).length,
  mappedControls:parts.filter(p=>p.atomIds?.length).length,
  referencedAtoms:new Set(parts.flatMap(p=>p.atomIds??[])).size,
  referencedBonds:new Set(parts.flatMap(p=>(p.bondIds??[]).map(([a,b])=>[a,b].sort((x,y)=>x-y).join("-")))).size,
  explainedDecisions:steps.filter(s=>Boolean(s.explanation?.trim())).length,
  controls:parts.map(p=>({text:p.text,category:p.controlPresentation?.category})),
  explanations:steps.map(s=>({title:s.title,text:s.explanation}))};
}
function inspect([reference,smiles,name]){
 const imported=moleculeFromSmiles(smiles);if(!imported.ok)return {reference,smiles,error:imported.error};
 const graph=imported.molecule,analysis=engine.analyzeMolecule(graph),local=analysis.name;
 const localProof=reconcileSystematicName(graph,local);
 const referenceProof=name?reconcileSystematicName(graph,name):null;
 const structural=deriveStructuralComponents(graph,local,analysis.mainChain);
 const languages={};
 for(const language of ["en","es"]){
  const activeName=language==="en"?translateSpanishIupacForDisplay(local):local;
  const localModel=engine.buildActiveIupacReasoning({molecule:graph,analyses:{current:analysis,legacy:analysis},convention:"current",language,
    displayedName:activeName,generatedNames:[activeName],canHighlight:true});
  const localParts=Object.values(localModel.fragments).flatMap(p=>[p,...p.additionalFragments??[]]);
  const fallback=!localModel.steps.length?buildStructuralPriorityReasoning({derivation:structural,language,graph,profile:"blue-book-2013"}):null;
  const fallbackParts=fallback?.steps.flatMap(s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[])??[];
  const verified=referenceProof?buildValidatedPriorityReasoning({graph,derivation:referenceProof,language,
    activeName:presentValidatedSystematicName(referenceProof,language).name,profile:"blue-book-2013"}):null;
  const verifiedParts=verified?.steps.flatMap(s=>s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[])??[];
  languages[language]={activeName,local:metrics(fallback?.steps??localModel.steps,fallback?fallbackParts:localParts),
    reference:verified?metrics(verified.steps,verifiedParts):null};
 }
 return {reference,smiles,local,status:localProof?.status??structural.status,referenceStatus:referenceProof?.status??"UNSUPPORTED",languages};
}
const groups=Object.fromEntries(Object.entries({primary,general,reserve,regression}).map(([k,v])=>[k,v.map(inspect)]));
console.log(JSON.stringify(groups,null,2));
