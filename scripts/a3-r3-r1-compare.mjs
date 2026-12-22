import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const dir=process.argv[2];
if(!dir)throw Error('Indica el directorio de evidencia');
const files=await readdir(dir);
function metrics(step){
 const controls=step.controls??[],visible=controls.filter(c=>c.visible);
 const repeated=items=>{const counts=new Map();for(const x of items.filter(Boolean))counts.set(x,(counts.get(x)??0)+1);
  return [...counts.values()].reduce((n,v)=>n+Math.max(0,v-1),0);};
 return [visible.length,controls.length-visible.length,new Set(controls.map(c=>c.scope).filter(Boolean)).size,
  visible.filter(c=>!c.scope).length,repeated(visible.map(c=>c.text)),
  repeated([step.explanation,...step.fragmentExplanations??[]]),(step.nameLinks??[]).length];
}
const lines=['# A3-R3-R1 · comparación visual','',
 'Base A3-R3 68cfccb5 y candidato. Los recuentos proceden del DOM con expansiones cerradas. Los controles sin ámbito explícito y los textos repetidos son indicadores para revisión, sin demostrar ambigüedad o equivalencia semántica. Las pruebas de modelo verifican los objetivos del grafo. La cobertura de enlaces cuenta referencias renderizadas. Estas métricas no miden carga cognitiva.','',
 '| Caso | Idioma | Etapa | Visibles | Ocultos | Ámbitos | Sin ámbito explícito | Texto repetido | Explicación repetida | Enlaces |',
 '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |'];
for(const file of files.filter(f=>/^before-.+-metrics\.json$/.test(f)).sort()){
 const match=/^before-(.+)-(es|en)-metrics\.json$/.exec(file);if(!match)continue;
 const before=JSON.parse(await readFile(join(dir,file),'utf8'));
 const after=JSON.parse(await readFile(join(dir,'after-'+match[1]+'-'+match[2]+'-metrics.json'),'utf8'));
 const used=new Set();
 for(const a of before){
  const index=after.findIndex((b,i)=>!used.has(i)&&b.title===a.title);
  if(index<0){lines.push('| '+match[1]+' | '+match[2]+' | '+a.title+' (sin pareja) | — | — | — | — | — | — | — |');continue;}
  used.add(index);const b=after[index],x=metrics(a),y=metrics(b);
  lines.push('| '+[match[1],match[2],b.title,...x.map((n,i)=>n+' → '+y[i])].join(' | ')+' |');
 }
}
await writeFile(join(dir,'comparison.md'),lines.join('\n')+'\n');
