import assert from 'node:assert/strict';import {before,after,test} from 'node:test';import {fileURLToPath} from 'node:url';import {createServer} from 'vite';import react from '@vitejs/plugin-react';import {moleculeFromSmiles} from '../app/openchemlib-adapter.ts';import {translateSpanishIupacForDisplay} from '../app/iupac-name-normalization.ts';
let server,analyze,build;
before(async()=>{server=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,logLevel:'error',appType:'custom',plugins:[react()],server:{middlewareMode:true,hmr:false}});({analyzeMolecule:analyze,buildActiveIupacReasoning:build}=await server.ssrLoadModule('/app/page.tsx'))});after(async()=>await server?.close());
function project(smiles,language,convention='current',override){const molecule=moleculeFromSmiles(smiles).molecule,analysis=analyze(molecule),name=override??(language==='es'?analysis.name:translateSpanishIupacForDisplay(analysis.name));return build({molecule,analyses:{current:analysis,legacy:analysis},convention,language,displayedName:name,generatedNames:[name],canHighlight:true})}
for(const [smiles,name] of [['CC(O)C','propan-2-ol'],['CCC(O)C','butan-2-ol']])test(`simple alcohol synthesis uses the verified root and locant: ${name}`,()=>{
 for(const language of ['es','en']){const model=project(smiles,language);const numbered=model.steps.find(s=>s.nameRole==='numbering'),parent=model.steps.find(s=>s.nameRole==='parent');assert.ok(numbered&&parent);assert.match(numbered.explanation,new RegExp(name.replaceAll('-','\\-')));assert.match(numbered.explanation,language==='es'?/raíz.*localizador.*sufijo/:/root.*locant.*suffix/);assert.match(parent.explanation,language==='es'?/raíz/:/root/);assert.ok(model.links.filter(p=>p.stepNumber).every(p=>model.steps.some(s=>s.number===p.stepNumber)));}
});
test('mismatched active names do not obtain an assembled-name assertion',()=>{const model=project('CC(O)C','es','current','propan-1-ol');assert.doesNotMatch(model.steps.map(s=>s.explanation).join(' '),/Al combinar la raíz/)});
test('1979 does not receive the current-profile synthesis',()=>{const model=project('CC(O)C','es','iupac-1979-es');assert.doesNotMatch(model.steps.map(s=>s.explanation).join(' '),/Al combinar la raíz/)});
test('hydroxybutanoic acid retains the complete local name and navigable stages in both languages',()=>{
 for(const [language,name] of [['es','ácido 3-hidroxibutanoico'],['en','3-hydroxybutanoic acid']]){
  const model=project('CC(O)CC(=O)O',language);assert.equal(model.displayedName,name);assert.equal(model.links.map(part=>part.text).join(''),name);
  assert.ok(model.steps.length);assert.ok(model.links.filter(part=>part.stepNumber).every(part=>model.steps.some(step=>step.number===part.stepNumber)));
 }
});
