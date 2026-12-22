import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
import {cases} from '../tests/a3-r3-r2-fixtures.mjs';
const [root,phase,out]=process.argv.slice(2);
if(!root||!phase||!out)throw Error('Usage: root phase output');
const load=name=>import(pathToFileURL(resolve(root,'app',name+'.ts')).href);
const [{moleculeFromSmiles},{reconcileSystematicName,presentValidatedSystematicName},{deriveStructuralComponents},{buildValidatedPriorityReasoning,buildStructuralPriorityReasoning},{reasoningFragmentId}]=
 await Promise.all(['openchemlib-adapter','validated-name-derivation','structural-derivation','reasoning-derivation-adapter','reasoning-visual-targets'].map(load));
await mkdir(out,{recursive:true});
for(const f of cases){
 const graph=moleculeFromSmiles(f.smiles).molecule,derivation=reconcileSystematicName(graph,f.name);
 const structuralEvidence=deriveStructuralComponents(graph,f.name);
 for(const language of ['es','en']){
  const model=derivation?buildValidatedPriorityReasoning({graph,derivation,structuralEvidence,language,profile:'blue-book-2013',
   activeName:presentValidatedSystematicName(derivation,language).name}):
   buildStructuralPriorityReasoning({derivation:structuralEvidence,graph,language,profile:'blue-book-2013'});
  const steps=(model?.steps??[]).map(s=>{
   const parts=s.fragments?[s.fragments,...s.fragments.additionalFragments??[]]:[];
   const texts=[s.explanation,s.advancedExplanation,...parts.map(p=>p.explanation)].filter(Boolean);
   const counts=new Map();for(const t of texts)counts.set(t,(counts.get(t)??0)+1);
   return {title:s.title,primary:parts.filter(p=>p.controlPresentation?.level==='primary').length,
    secondary:parts.filter(p=>p.controlPresentation&&p.controlPresentation.level!=='primary').length,
    unclassified:parts.filter(p=>!p.controlPresentation).length,
    disclosures:Number(parts.some(p=>p.controlPresentation&&p.controlPresentation.level!=='primary')),
    consolidated:Object.keys(s.controlAliases??{}).length,
    targets:parts.filter(p=>Boolean(s.fragmentTargets[reasoningFragmentId(s.number,p)])).length,
    repeatedText:[...counts.values()].reduce((n,c)=>n+Math.max(0,c-1),0),
    technicalTerms:texts.filter(t=>/derivación FULL|FULL derivation|adaptador no infiere|adapter does not infer|nombre activo|active name|intervalos escritos validados/i.test(t)).length};
  });
  await writeFile(resolve(out,`${phase}-${f.id}-${language}-model.json`),JSON.stringify({status:derivation?.status??structuralEvidence.status,steps},null,2));
 }
}
