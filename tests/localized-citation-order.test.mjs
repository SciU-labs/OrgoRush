import test from "node:test";
import assert from "node:assert/strict";
import {moleculeFromSmiles} from "../app/openchemlib-adapter.ts";
import {reconcileSystematicName,presentValidatedSystematicName} from "../app/validated-name-derivation.ts";
import {buildValidatedPriorityReasoning} from "../app/reasoning-derivation-adapter.ts";

function evaluate(smiles,name,language,activeName){
  const graph=moleculeFromSmiles(smiles).molecule,derivation=reconcileSystematicName(graph,name);
  assert.ok(derivation);const display=activeName??presentValidatedSystematicName(derivation,language).name;
  const model=buildValidatedPriorityReasoning({graph,derivation,language,activeName:display,profile:"blue-book-2013"});
  return {graph,derivation,display,model,order:model.steps.find(step=>step.alphabeticalOrder)?.alphabeticalOrder};
}

test("fluoxetine citation keys follow the verified active name in each language",()=>{
  const smiles="CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F",name="N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine";
  for(const [language,expected] of [["es",["fenil","metil","trifluorometilfenoxi"]],["en",["methyl","phenyl","trifluoromethylphenoxy"]]]){
    const {display,model,order}=evaluate(smiles,name,language);assert.ok(order);
    assert.deepEqual(order.groups.map(group=>group.comparisonName),expected);
    const stage=model.steps.find(step=>step.alphabeticalOrder);assert.equal(stage.componentIds.length,3);
    let index=-1;for(const group of order.groups){const next=display.indexOf(group.sourceName,index+1);assert.ok(next>index,group.sourceName);index=next;}
    assert.match(order.groups[2].name,/trifluoro/);
  }
});

test("internal di is retained while external tri is excluded",()=>{
  for(const language of ["es","en"]){
    const lidocaine=evaluate("CCN(CC)CC(=O)Nc1c(C)cccc1C","2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide",language).order;
    assert.ok(lidocaine);assert.ok(lidocaine.groups.every(group=>group.comparisonName.startsWith("di")));
    const tnt=evaluate("Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]","2-methyl-1,3,5-trinitrobenzene",language).order;
    assert.ok(tnt);const nitro=tnt.groups.find(group=>group.multiplier==="tri");assert.equal(nitro?.comparisonName,"nitro");
  }
});

test("methyl and methoxy use the order and locants of the active name",()=>{
  const smiles="COc1ccc(C)cc1",name="1-metil-4-metoxibenceno";
  const es=evaluate(smiles,name,"es").order;
  assert.deepEqual(es.groups.map(group=>[group.comparisonName,group.locants]),[["metil",[1]],["metoxi",[4]]]);
  const en=evaluate(smiles,name,"en","1-methoxy-4-methylbenzene").order;
  assert.ok(en);assert.deepEqual(en.groups.map(group=>[group.comparisonName,group.locants]),[["methoxy",[1]],["methyl",[4]]]);
});

test("unverified or incompatible active spelling does not produce an alphabetical assertion",()=>{
  const smiles="COc1ccc(C)cc1",name="1-metil-4-metoxibenceno";
  assert.equal(evaluate(smiles,name,"en","1-methyl-4-methoxybenzene").order,undefined);
  assert.equal(evaluate(smiles,name,"en",name).order,undefined);
  const {graph,derivation}=evaluate(smiles,name,"es");
  const methoxy=derivation.components.find(component=>component.citationKey==="metoxi");
  const [a,b]=methoxy.bondIds[0];
  const altered={...graph,bonds:graph.bonds.filter(([x,y])=>!(a===x&&b===y||a===y&&b===x))};
  const stale=buildValidatedPriorityReasoning({graph:altered,derivation,language:"es",activeName:name,profile:"blue-book-2013"});
  assert.ok(!stale.steps.some(step=>step.alphabeticalOrder),"a stale component bond cannot support citation order");
});
