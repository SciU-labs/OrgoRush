import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const dir=process.argv[2];if(!dir)throw Error('Missing evidence directory');
const files=await readdir(dir);
const keys=['primary','secondary','unclassified','disclosures','consolidated','targets','repeatedText','technicalTerms'];
const totals=model=>Object.fromEntries(keys.map(k=>[k,model.steps.reduce((n,s)=>n+(s[k]??0),0)]));
const lines=['# A3-R3-R2 · comparación','',
 'Base: PR #35 fusionado. Recuentos del modelo de presentación. Las referencias de nombre se cuentan en el DOM de las capturas. Los textos repetidos y términos técnicos son indicadores literales. No se ha medido carga cognitiva con usuarios. La vista móvil es emulada.','',
 '| Caso / idioma | soporte | '+keys.join(' | ')+' | enlaces de nombre |','|---|---|'+keys.map(()=> '---:').join('|')+'|---:|'];
for(const file of files.filter(f=>/^before-.+-model\.json$/.test(f)).sort()){
 const id=file.slice(7,-11);
 const before=JSON.parse(await readFile(join(dir,file),'utf8')),after=JSON.parse(await readFile(join(dir,'after-'+id+'-model.json'),'utf8'));
 const a=totals(before),b=totals(after);
 const links=async phase=>JSON.parse(await readFile(join(dir,phase+'-'+id+'-metrics.json'),'utf8')).reduce((n,s)=>n+(s.nameLinks??[]).length,0);
 lines.push('| '+[id,before.status+' → '+after.status,...keys.map(k=>a[k]+' → '+b[k]),(await links('before'))+' → '+(await links('after'))].join(' | ')+' |');
}
await writeFile(join(dir,'comparison.md'),lines.join('\n')+'\n');
