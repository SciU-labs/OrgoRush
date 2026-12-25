import {readdir,readFile} from "node:fs/promises";
import {join} from "node:path";
const dir=process.argv[2];
const files=await readdir(dir).catch(()=>[]);
const rows=[];
for(const file of files.filter(f=>/^(before|after)-\d+-es-semi-desktop\.json$/.test(f))){
  const d=JSON.parse(await readFile(join(dir,file),"utf8"));
  const controls=d.controls??[],stages=d.stageEvidence??[];
  const sentences=stages.flatMap(s=>[s.explanation,s.rationale])
    .flatMap(s=>s.split(/(?<=[.!?])\s+/)).map(s=>s.trim()).filter(s=>s.length>20);
  const repeat=sentences.length-new Set(sentences).size;
  const text=stages.map(s=>s.explanation).join(" ");
  const roles=["carbonílico","oxígeno de enlace","hidroxilo carboxílico","fenólico","nitrógeno","anillo"]
    .filter(s=>text.toLowerCase().includes(s));
  const counts=Object.fromEntries(["primary","secondary","complementary"].map(level=>
    [level,controls.filter(c=>c.level===level).length]));
  rows.push({phase:d.phase,id:d.id,route:d.route,support:d.support,stages:stages.length,
    decisions:new Set((d.decisions??[]).flat()).size,visibleRoleIndicators:roles,
    controls:{...counts,unclassified:controls.filter(c=>!c.level).length,
      structural:controls.filter(c=>c.structural).length,
      nameLinks:d.nameLinks},literalRepeatedSentences:repeat,
    internalIdIndicators:(text.match(/(?:Átomo de carbono|Carbon atom)\s+\d+/gi)??[]).length,
    synthesis:stages.some(s=>/construir el nombre|assemble the name/i.test(s.title))
      || /nombre mostrado|displayed name|en «.+».*prefijos preceden|nombra el sistema del anillo|names the ring system/i.test(text)});
}
rows.sort((a,b)=>a.phase.localeCompare(b.phase)||a.id.localeCompare(b.id));
const totals={};
for(const phase of ["before","after"]){
  const list=rows.filter(r=>r.phase===phase);
  totals[phase]={cases:list.length,support:Object.fromEntries(["FULL","PARTIAL","UNSUPPORTED","LOCAL"].map(s=>
    [s,list.filter(r=>r.support===s).length])),
    stages:list.reduce((n,r)=>n+r.stages,0),decisions:list.reduce((n,r)=>n+r.decisions,0),
    repeatedSentences:list.reduce((n,r)=>n+r.literalRepeatedSentences,0),
    internalIdIndicators:list.reduce((n,r)=>n+r.internalIdIndicators,0),
    controls:Object.fromEntries(["primary","secondary","complementary","unclassified","structural","nameLinks"]
      .map(k=>[k,list.reduce((n,r)=>n+r.controls[k],0)])),
    synthesis:list.filter(r=>r.synthesis).length};
}
console.log(JSON.stringify({scope:"Spanish semi-developed desktop, default collapsed controls",
  method:"Rendered properties. Role indicators and synthesis are text heuristics requiring manual review. Structural and hierarchy categories may overlap. Decision IDs are model annotations. Chemical label correctness requires review.",
  totals,rows},null,2));
