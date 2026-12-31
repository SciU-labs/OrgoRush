import { writeFile } from "node:fs/promises";
import { moleculeFromSmiles } from "../app/openchemlib-adapter.ts";
import { reconcileSystematicName, presentValidatedSystematicName } from "../app/validated-name-derivation.ts";
import { buildValidatedPriorityReasoning } from "../app/reasoning-derivation-adapter.ts";
import { verifiedScopedAlkanylLocant } from "../app/named-alkanyl-evidence.ts";

const cases=[
  ["metoprolol","COCCc1ccc(OCC(O)CNC(C)C)cc1","1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol"],
  ["retained-alkyl","CC(C)(C)NCC(O)c1ccc(O)c(CO)c1","4-[2-(tert-butylamino)-1-hydroxyethyl]-2-(hydroxymethyl)phenol"],
];
const records=[];
for(const [id,smiles,english] of cases){
  const graph=moleculeFromSmiles(smiles).molecule;
  const canonical=reconcileSystematicName(graph,english);
  if(!canonical)throw new Error("Unreconciled "+id);
  for(const language of ["en","es"]){
    const name=presentValidatedSystematicName(canonical,language).name;
    const derivation=reconcileSystematicName(graph,name);
    if(!derivation)throw new Error("Unreconciled "+name);
    const evaluate=d=>buildValidatedPriorityReasoning({graph,derivation:d,activeName:name,language,profile:"blue-book-2013"});
    const model=evaluate(derivation);
    const component=derivation.components.find(c=>c.equivalentInternalNumberings?.length && c.scopedWrittenLocants?.length);
    const mutations=[];
    if(component){
      for(const [label,mutate] of [
        ["missing-equivalents",c=>delete c.equivalentInternalNumberings],
        ["wrong-atom",c=>{c.scopedWrittenLocants[0].atomId=16;}],
        ["wrong-numbering",c=>{c.internalNumbering[0][1]=99;}],
        ["missing-bond",c=>{c.bondIds=[];}],
        ["wrong-bond",c=>{c.bondIds=[[10,11]];}],
        ["wrong-interval",c=>{c.scopedWrittenLocants[0].end++;}],
      ]){
        const copy=structuredClone(derivation), c=copy.components.find(x=>x.id===component.id);
        mutate(c);
        mutations.push({label,coverage:evaluate(copy).coverage?.coverage,
          verified:verifiedScopedAlkanylLocant(graph,c,c.scopedWrittenLocants[0],name)});
      }
    }
    records.push({id,language,name,coverage:model.coverage?.coverage,
      scopedLocants:component?.scopedWrittenLocants?.map(w=>({...w,text:name.slice(w.start,w.end)}))??[],
      classification:model.pedagogicalDecisions.filter(d=>d.id.startsWith("substituent-composition:"))
        .map(({result,rule,atomIds,bondIds})=>({result,rule,atomIds,bondIds})),mutations});
  }
}
const destination=process.env.ORGORUSH_REMEDIATION_EVIDENCE;
if(!destination)throw new Error("Set ORGORUSH_REMEDIATION_EVIDENCE to an output path");
await writeFile(destination,JSON.stringify(records,null,2)+"\n");
