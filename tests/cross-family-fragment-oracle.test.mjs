import assert from "node:assert/strict";
import {test,after} from "node:test";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";
import {buildReasoningNameLinkParts} from "../app/reasoning-name-links.ts";
import {createServer} from "./helpers/bundled-test-server.mjs";
import {projectNameConstruction} from "../app/name-centered-reasoning.ts";
import {parentStructureSelectionReasoning} from "../app/reasoning-parent-selection.ts";
import {HETEROCYCLE_DEFINITIONS} from "../app/heterocycle-registry.ts";

process.env.ORGORUSH_BUNDLED_TEST_LOADER="1";
const server=await createServer({});
const page=await server.ssrLoadModule("/app/page.tsx");
after(()=>server.close());

test("registered heterocyclic parents retain their graph identity and complete ring maps",()=>{
  assert.equal(HETEROCYCLE_DEFINITIONS.length,15);
  for(const definition of HETEROCYCLE_DEFINITIONS){
    const graph=moleculeFromSmiles(definition.smiles).molecule;
    const ring=graph.rings.find(r=>r.atomIds.length===definition.size);
    assert.ok(ring,definition.id);
    assert.equal(page.registeredHeterocycleParentForRing(graph,ring)?.id,definition.id);
    const analysis=page.analyzeMolecule(graph);
    assert.equal(analysis.name,definition.name.es.toLocaleLowerCase("es"),definition.id);
    assert.equal(analysis.mainChain.length,definition.size,definition.id);
    assert.equal(new Set(analysis.mainChain).size,definition.size,definition.id);
    assert.ok(ring.atomIds.every(id=>analysis.mainChain.includes(id)),definition.id);
    assert.deepEqual([...analysis.numberedAtoms.values()].sort((a,b)=>a-b),
      Array.from({length:definition.size},(_,i)=>i+1),definition.id);
  }
});
const sorted=ids=>[...ids].sort((a,b)=>a-b);
function chemistry(smiles){
  const parsed=moleculeFromSmiles(smiles);assert.ok(parsed.ok);
  const graph=parsed.molecule;
  const element=id=>graph.atoms.find(a=>a.id===id)?.element??"C";
  const neighbors=id=>graph.bonds.filter(([a,b])=>a===id||b===id).map(([a,b])=>a===id?b:a);
  const bond=(a,b)=>graph.bonds.find(([x,y])=>x===a&&y===b||x===b&&y===a);
  const cut=(start,a,b)=>{const found=new Set([start]), queue=[start];while(queue.length){
    const x=queue.pop();for(const y of neighbors(x)){
      if(x===a&&y===b||x===b&&y===a||found.has(y))continue;
      found.add(y);queue.push(y);
    }}return [...found];};
  const carbonyl=()=>graph.atoms.find(a=>element(a.id)==="C"&&neighbors(a.id).some(n=>element(n)==="O"&&(bond(a.id,n)?.[2]??1)===2))?.id;
  return {graph,element,neighbors,bond,cut,carbonyl};
}
function exact(actual,expected,label){assert.ok(actual,label);assert.deepEqual(sorted(actual),sorted(expected),label);}
function checkEdges(c,ids,edges,label){
  for(const [a,b] of edges){assert.ok(ids.includes(a)&&ids.includes(b)&&c.bond(a,b),label);}
}
function localLinks(c,name){
  const derivation=reconcileSystematicName(c.graph,name);assert.equal(derivation?.status,"FULL",name);
  const model=buildValidatedPriorityReasoning({graph:c.graph,derivation,language:"en",profile:"blue-book-2013",activeName:name});
  const fragments=Object.fromEntries(model.steps.filter(s=>s.fragments).map(s=>[s.number,s.fragments]));
  return {derivation,links:buildReasoningNameLinkParts(name,fragments,model.steps),model};
}
function appLinks(c,name){
  const current=page.analyzeMolecule(c.graph),legacy=page.analyzeMolecule(c.graph,[],"iupac-1979-legacy");
  return page.buildActiveIupacReasoning({molecule:c.graph,analyses:{current,legacy},convention:"current",
    language:"en",displayedName:name,generatedNames:[name],canHighlight:true}).links;
}
test("3-methylhexane: longest carbon path, branch and locant",()=>{
  const c=chemistry("CCC(C)CCC"), links=appLinks(c,"3-methylhexane");
  const paths=[];
  function walk(path){paths.push(path);for(const n of c.neighbors(path.at(-1)))
    if(c.element(n)==="C"&&!path.includes(n))walk([...path,n]);}
  for(const a of c.graph.atoms)walk([a.id]);
  const longest=paths.filter(p=>p.length===Math.max(...paths.map(q=>q.length)));
  assert.equal(longest.length,2);const chain=longest[0];
  const branch=c.graph.atoms.find(a=>!chain.includes(a.id)).id;
  const site=c.neighbors(branch)[0];const pos=chain.indexOf(site)+1;
  assert.equal(Math.min(pos,chain.length+1-pos),3);
  exact(links.find(l=>l.text==="hexane")?.atomIds,chain,"parent");
  exact(links.find(l=>l.text==="3-methyl")?.atomIds,[branch],"methyl");
  assert.ok(c.bond(site,branch));
});
test("butanedioic acid: parent, both carboxyls and written markers",()=>{
  const c=chemistry("O=C(O)CCC(=O)O"), {derivation,links}=localLinks(c,"butanedioic acid");
  const carbons=c.graph.atoms.filter(a=>c.element(a.id)==="C").map(a=>a.id);
  const ends=carbons.filter(id=>c.neighbors(id).filter(n=>c.element(n)==="O").length===2);
  assert.equal(ends.length,2);
  const groups=ends.map(id=>[id,...c.neighbors(id).filter(n=>c.element(n)==="O")]);
  exact(derivation.components.find(x=>x.id==="parent").atomIds,carbons,"four carbons");
  exact(links.find(l=>l.text==="butan")?.atomIds,carbons,"written parent");
  for(const text of ["dioic acid","acid"]){
    const component=derivation.components.find(x=>x.id===(text==="acid"?"acid-marker":"suffix"));
    exact(component.atomIds,groups.flat(),text);
  }
  for(const group of groups)assert.ok(group.slice(1).every(n=>c.bond(group[0],n)));
});
test("tertiary amine: N-bound ethyl and methyl remain separate from propyl",()=>{
  const c=chemistry("CCCN(C)CC"), links=appLinks(c,"N-ethyl-N-methylpropan-1-amine");
  const n=c.graph.atoms.find(a=>c.element(a.id)==="N").id;
  const branches=c.neighbors(n).map(x=>c.cut(x,x,n));
  for(const [text,length] of [["ethyl",2],["methyl",1],["propan",3]]){
    const branch=branches.find(b=>b.length===length);assert.ok(branch);
    const link=links.find(l=>l.text===text);assert.ok(link,text);
    exact(link.atomIds,text==="propan"?branch:[...branch,n],text);
    if(text!=="propan")assert.ok(link.bondIds?.some(([a,b])=>a===n||b===n));
  }
});
test("ibuprofen: independent parent and nested aromatic locant scopes",()=>{
  const c=chemistry("CC(C)Cc1ccc(C(C)C(=O)O)cc1");
  const {derivation,links}=localLinks(c,"2-[4-(2-methylpropyl)phenyl]propanoic acid");
  const acid=c.carbonyl();
  const alpha=c.neighbors(acid).find(n=>c.element(n)==="C");
  const parentCarbons=[acid,alpha,...c.neighbors(alpha).filter(n=>n!==acid&&c.element(n)==="C"&&c.neighbors(n).length===1)];
  exact(derivation.components.find(x=>x.id==="parent").atomIds,parentCarbons,"propanoic chain");
  const ring=c.graph.rings.find(r=>r.kind==="aromatic").atomIds;
  const branchEntry=ring.flatMap(r=>c.neighbors(r).filter(n=>!ring.includes(n)&&c.element(n)==="C"&&n!==alpha).map(n=>[r,n]))[0];
  const branch=c.cut(branchEntry[1],...branchEntry);
  assert.equal(branch.length,4);
  exact(derivation.components.find(x=>x.id==="aryl-prefix").atomIds,branch,"nested methylpropyl");
  exact(links.find(l=>l.text==="4-(2-methylpropyl)phenyl")?.atomIds,[...ring,...branch],"composite aryl");
  assert.equal(derivation.components.find(x=>x.id==="aryl").locant,2);
  assert.equal(derivation.components.find(x=>x.id==="aryl-prefix").locant,4);
  checkEdges(c,parentCarbons,[[acid,alpha]],"acid attachment");
});
test("metoprolol: parent alcohol and independently numbered amino and aryloxy branches",()=>{
  const c=chemistry("COCCc1ccc(OCC(O)CNC(C)C)cc1");
  const {derivation,links}=localLinks(c,"1-[4-(2-methoxyethyl)phenoxy]-3-(propan-2-ylamino)propan-2-ol");
  const alcoholO=c.graph.atoms.find(a=>c.element(a.id)==="O"&&c.neighbors(a.id).length===1).id;
  const middle=c.neighbors(alcoholO)[0], ends=c.neighbors(middle).filter(n=>c.element(n)==="C");
  const parent=[middle,...ends];
  const n=c.graph.atoms.find(a=>c.element(a.id)==="N").id;
  const aminoEnd=ends.find(e=>c.neighbors(e).includes(n));
  const amino=c.cut(n,n,aminoEnd);
  const oxyEnd=ends.find(e=>e!==aminoEnd), oxy=c.neighbors(oxyEnd).find(n=>c.element(n)==="O");
  const aryloxy=c.cut(oxy,oxy,oxyEnd);
  exact(derivation.components.find(x=>x.id==="parent").atomIds,parent,"propan-2-ol");
  exact(links.find(l=>l.text==="3-(propan-2-ylamino)")?.atomIds,amino,"amino composite");
  exact(links.find(l=>l.text==="1-[4-(2-methoxyethyl)phenoxy]")?.atomIds,aryloxy,"aryloxy composite");
  const alkyl=amino.filter(id=>id!==n);
  exact(derivation.components.find(x=>x.id==="group-30-alkyl").atomIds,alkyl,"propan-2-yl");
  assert.ok(c.bond(n,alkyl.find(id=>c.neighbors(id).filter(x=>c.element(x)==="C").length===2)));
});
test("phenyl benzoate: graph-verified acid, oxygen-bound phenyl and ester linkage",()=>{
  const c=chemistry("O=C(Oc1ccccc1)c1ccccc1"), carbon=c.carbonyl();
  const esterO=c.neighbors(carbon).find(n=>c.element(n)==="O"&&(c.bond(carbon,n)?.[2]??1)===1);
  const acidRing=c.neighbors(carbon).find(n=>c.element(n)==="C");
  const phenyl=c.neighbors(esterO).find(n=>n!==carbon);
  assert.notEqual(acidRing,phenyl);
  assert.equal(c.cut(phenyl,esterO,phenyl).length,6);
  assert.equal(c.cut(acidRing,carbon,acidRing).length,6);
  for(const [name,language,acidLabel,organicLabel] of [
    ["phenyl benzoate","en","benzoate","phenyl"],
    ["benzoato de fenilo","es","benzoato","de fenilo"]]){
    const result=projectNameConstruction({steps:[],links:[],name,graph:c.graph,language,allowEster:true});
    for(const [label,expected] of [
      [acidLabel,[...c.cut(acidRing,carbon,acidRing),carbon,...c.neighbors(carbon).filter(n=>n!==esterO&&c.element(n)==="O")]],
      [organicLabel,c.cut(phenyl,esterO,phenyl)]]){
      const link=result.links.find(l=>l.text===label);assert.ok(link?.stepNumber,label);
      const step=result.steps.find(s=>s.number===link.stepNumber);
      exact(step.target.atomIds,expected,label);
    }
    const functionStep=result.steps.find(s=>s.title.includes(language==="en"?"principal group":"función principal"));
    checkEdges(c,functionStep.target.atomIds,[[carbon,esterO],[esterO,phenyl]],"ester linkage");
  }
  assert.equal(reconcileSystematicName(c.graph,"phenyl benzoate"),null);
});

test("ester names do not serve as evidence of one selected parent",()=>{
  for(const smiles of ["O=C(Oc1ccccc1)c1ccccc1","CC(=O)OCC","CCC(=O)OC"]){
    const c=chemistry(smiles), analysis=page.analyzeMolecule(c.graph);
    assert.equal(analysis.primaryFunctionalGroup,"ester",smiles);
    for(const language of ["en","es"])
      assert.equal(parentStructureSelectionReasoning(c.graph,analysis,language,analysis.name,"blue-book-2013"),undefined,smiles);
  }
});
