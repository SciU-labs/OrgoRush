// Compare two reports from report:cip without redistributing corpus structures.
import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import assert from "node:assert/strict";

const [beforeDir,afterDir,output]=process.argv.slice(2);
if (!output) throw new Error("Usage: node compare.mjs BEFORE_DIRECTORY AFTER_DIRECTORY OUTPUT.tsv");
const load=(dir,name)=>JSON.parse(readFileSync(join(dir,name+".json"),"utf8"));
const beforeSummary=load(beforeDir,"summary"), afterSummary=load(afterDir,"summary");
assert.equal(beforeSummary.corpus,afterSummary.corpus);
const index=dir=>{
  const rows=load(dir,"observations"), indexed=new Map(rows.map(r=>[
    [r.id,r.sourceUnit ?? r.unit?.join("-") ?? ""].join("/"),r]));
  assert.equal(indexed.size,rows.length,"Each source unit must be unique");
  return indexed;
};
const before=index(beforeDir), after=index(afterDir);
if(!beforeSummary.corpus.startsWith("OrgoRush")) assert.equal(before.size,after.size);
for(const key of before.keys()) assert.ok(after.has(key),"Missing "+key);
const lines=["id/unit\tbefore\tafter\tdepthBefore\tdepthAfter\trequiredRules\tdeepOccurrences"];
const changes=[],depths={},statusChanges={};
let visits=0, largest=0, unavailable=0;
for(const [key,row] of after){
  const old=before.get(key);
  if(old){
    assert.deepEqual(old.expected,row.expected,"Oracle changed for "+key);
    assert.deepEqual(old.unit,row.unit,"Mapping changed for "+key);
    assert.deepEqual(old.sourceRules,row.sourceRules,"Required rules changed for "+key);
  }
  if(!old || old.status!==row.status || old.depth!==row.depth || old.obtained!==row.obtained){
    changes.push({key,before:old?.status,after:row.status,from:old?.obtained,to:row.obtained,depth:row.depth});
    const transition=(old?.status ?? "added")+" -> "+row.status;
    statusChanges[transition]=(statusChanges[transition]??0)+1;
  }
  if(row.depth!=null) depths[row.depth]=(depths[row.depth]??0)+1;
  else unavailable++;
  visits+=row.deepOccurrences??0;
  largest=Math.max(largest,row.deepOccurrences??0);
  lines.push([key,old?.status??"added",row.status,old?.depth,row.depth,
    row.sourceRules?.join(",") ?? row.requiredRule,row.deepOccurrences??0].join("\t"));
}
writeFileSync(output,lines.join("\n")+"\n");
console.log(JSON.stringify({before:beforeSummary.sourceCommit,after:afterSummary.sourceCommit,
  previous:before.size,current:after.size,statusChanges,depths,unavailable,
  provenDeepOccurrences:visits,maximumPerUnit:largest,changes},null,2));
