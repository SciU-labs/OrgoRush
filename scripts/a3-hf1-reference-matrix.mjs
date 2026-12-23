import {readFile, writeFile} from 'node:fs/promises';
import {Molecule} from 'openchemlib';
import {cases} from '../tests/fixtures/a3-hf1-cases.mjs';
import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';
import {reconcileSystematicName,presentValidatedSystematicName} from '../app/validated-name-derivation.ts';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {translateSpanishIupacToOpsin} from '../app/iupac-name-normalization.ts';

const receiptFile=new URL('../tests/fixtures/a3-hf1-opsin.json',import.meta.url);
const identity=smiles=>Molecule.fromSmiles(smiles).getIDCode();
if(process.argv.includes('--refresh')){
  const receipts=[];
  for(const item of cases){
    const url='https://www.ebi.ac.uk/opsin/ws/'+encodeURIComponent(item.name)+'.json';
    const response=await fetch(url);
    const body=await response.json();
    receipts.push({id:item.id,name:item.name,url,http:response.status,status:body.status,smiles:body.smiles??null,message:body.message??''});
  }
  await writeFile(receiptFile,JSON.stringify(receipts,null,2)+'\n');
}
const receipts=JSON.parse(await readFile(receiptFile,'utf8'));
const results=cases.map(item=>{
  const receipt=receipts.find(r=>r.id===item.id);
  const matches=Boolean(receipt?.name===item.name&&receipt.status==='SUCCESS'&&receipt.smiles&&identity(receipt.smiles)===identity(item.smiles));
  const imported=moleculeFromSmiles(item.smiles);
  const derivation=imported.ok?reconcileSystematicName(imported.molecule,item.name):null;
  return {id:item.id,referenceMatches:matches,imported:imported.ok,coverage:derivation?.status??'UNSUPPORTED'};
});
if(process.argv.includes('--report')){
  const server=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,logLevel:'error',
    appType:'custom',server:{middlewareMode:true,hmr:false}});
  try{
    const {analyzeMolecule,externalCandidateNeedsNeutralLocalName}=await server.ssrLoadModule('/app/page.tsx');
    const rows=cases.map((item,i)=>{
      const graph=moleculeFromSmiles(item.smiles).molecule;
      const current=analyzeMolecule(graph,[],'blue-book-2013');
      const legacy=analyzeMolecule(graph,[],'iupac-1979-legacy');
      const derivation=reconcileSystematicName(graph,item.name);
      const spanish=derivation&&presentValidatedSystematicName(derivation,'es');
      const requiresExternal=externalCandidateNeedsNeutralLocalName(graph,current);
      return {...results[i],reconciledCoverage:results[i].coverage,
        coverage:derivation?.status==='FULL'?'FULL':requiresExternal?'UNSUPPORTED':'PARTIAL',
        referenceName:item.name,verifiedSpanishName:spanish?.localized?spanish.name:null,
        currentLocalName:current.name,
        currentEnglishProjection:translateSpanishIupacToOpsin(current.name),
        legacyLocalName:legacy.name,localNameRequiresExternal:requiresExternal,
        localLimitation:current.cyclicUnsupported??null};
    });
    await writeFile(new URL('../docs/evidence/a3-hf1/matrix.json',import.meta.url),JSON.stringify(rows,null,2)+'\n');
  }finally{await server.close();}
}else console.log(JSON.stringify(results,null,2));
if(results.some(r=>!r.referenceMatches))process.exitCode=1;
